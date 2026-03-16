use axum::{
    Router,
    http::{self, HeaderName, HeaderValue, Method},
    routing::{delete, get, post, put},
};
use std::sync::Arc;
use tokio::sync::RwLock;
use tower_http::{
    cors::CorsLayer,
    set_header::SetResponseHeaderLayer,
};
use tracing::{error, info, level_filters::LevelFilter, warn};
use tracing_subscriber::EnvFilter;

use backend::{
    auth,
    config::{self, SharedConfig},
    environment::{ENVIRONMENT, Environment},
    handlers::*,
    tasks::run_daily_purge,
    unifi_api::{UNIFI_API, UnifiAPI},
};

#[tokio::main]
async fn main() {
    // Initialize tracing
    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::builder()
                .with_env_var("BACKEND_LOG_LEVEL")
                .with_default_directive(LevelFilter::INFO.into())
                .from_env_lossy(),
        )
        .init();

    // Load environment variables
    let env = match Environment::try_new() {
        Ok(env) => env,
        Err(e) => {
            error!("Failed to load environment variables: {e}");
            std::process::exit(1);
        }
    };
    ENVIRONMENT
        .set(env)
        .expect("Failed to set environment variables");
    let environment = ENVIRONMENT.get().expect("Environment not set");

    // Load persisted application config
    let app_config: SharedConfig = Arc::new(RwLock::new(config::load_config()));

    // Connect to UniFi Controller
    loop {
        match UnifiAPI::try_new().await {
            Ok(api) => {
                UNIFI_API.set(api).expect("Failed to set UnifiAPI");
                info!("Successfully connected to Unifi controller");
                break;
            }
            Err(e) => {
                error!("Failed to initialize UnifiAPI wrapper: {}", e);
                warn!("Retrying connection in 5 seconds...");
                tokio::time::sleep(std::time::Duration::from_secs(5)).await;
            }
        }
    }

    // Start scheduled tasks
    tokio::spawn(run_daily_purge(environment.timezone));

    // CORS: restrict to the app's own origin in production
    let allowed_origin = environment
        .app_base_url
        .parse::<HeaderValue>()
        .unwrap_or_else(|_| HeaderValue::from_static("*"));

    let cors = CorsLayer::new()
        .allow_headers([http::header::CONTENT_TYPE, http::header::COOKIE])
        .allow_methods([Method::POST, Method::GET, Method::DELETE, Method::PUT])
        .allow_origin(allowed_origin)
        .allow_credentials(true);

    // Build routes
    let app = Router::new()
        // Health (unauthenticated)
        .route("/api/health", get(health_check_handler))
        // Auth (unauthenticated)
        .route("/api/auth/login", get(auth::login_handler))
        .route("/api/auth/callback", get(auth::callback_handler))
        .route("/api/auth/logout", post(auth::logout_handler))
        .route("/api/auth/me", get(auth::me_handler))
        // Vouchers
        .route("/api/vouchers", get(get_vouchers_handler))
        .route("/api/vouchers", post(create_voucher_handler))
        .route("/api/vouchers/details", get(get_voucher_details_handler))
        .route("/api/vouchers/expired", delete(delete_expired_handler))
        .route(
            "/api/vouchers/expired/rolling",
            delete(delete_expired_rolling_handler),
        )
        .route("/api/vouchers/newest", get(get_newest_voucher_handler))
        .route("/api/vouchers/rolling", get(get_rolling_voucher_handler))
        .route(
            "/api/vouchers/rolling",
            post(create_rolling_voucher_handler),
        )
        .route("/api/vouchers/selected", delete(delete_selected_handler))
        // Config: presets
        .route("/api/config/presets", get(get_presets_handler))
        .route("/api/config/presets", post(create_preset_handler))
        .route("/api/config/presets/{id}", put(update_preset_handler))
        .route("/api/config/presets/{id}", delete(delete_preset_handler))
        // Config: templates
        .route("/api/config/templates", get(get_templates_handler))
        .route("/api/config/templates", post(create_template_handler))
        .route("/api/config/templates/{id}", put(update_template_handler))
        .route(
            "/api/config/templates/{id}",
            delete(delete_template_handler),
        )
        // Config: settings
        .route("/api/config/settings", get(get_settings_handler))
        .route("/api/config/settings", put(update_settings_handler))
        // Shared state & middleware
        .with_state(app_config)
        .layer(cors)
        // Security headers
        .layer(SetResponseHeaderLayer::overriding(
            HeaderName::from_static("x-content-type-options"),
            HeaderValue::from_static("nosniff"),
        ))
        .layer(SetResponseHeaderLayer::overriding(
            HeaderName::from_static("x-frame-options"),
            HeaderValue::from_static("DENY"),
        ))
        .layer(SetResponseHeaderLayer::overriding(
            HeaderName::from_static("referrer-policy"),
            HeaderValue::from_static("strict-origin-when-cross-origin"),
        ))
        .layer(SetResponseHeaderLayer::overriding(
            HeaderName::from_static("x-xss-protection"),
            HeaderValue::from_static("1; mode=block"),
        ))
        .layer(SetResponseHeaderLayer::overriding(
            HeaderName::from_static("permissions-policy"),
            HeaderValue::from_static("camera=(), microphone=(), geolocation=()"),
        ));

    let bind_address = format!(
        "{}:{}",
        environment.backend_bind_host, environment.backend_bind_port
    );

    let listener = tokio::net::TcpListener::bind(&bind_address)
        .await
        .expect("Could not bind listener");

    info!("Server running on http://{}", bind_address);

    axum::serve(listener, app)
        .await
        .expect("Axum server should never error");
}

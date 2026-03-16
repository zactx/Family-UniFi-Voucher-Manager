use axum::{
    extract::Query,
    http::StatusCode,
    response::{Json, Redirect},
};
use axum_extra::extract::CookieJar;
use axum_extra::extract::cookie::Cookie;
use jsonwebtoken::{DecodingKey, EncodingKey, Header, Validation, decode, encode};
use serde::{Deserialize, Serialize};
use tracing::{error, info, warn};

use crate::environment::ENVIRONMENT;

pub const AUTH_COOKIE_NAME: &str = "uvm_session";

// Google OAuth2 endpoints
const GOOGLE_AUTH_URL: &str = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL: &str = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL: &str = "https://www.googleapis.com/oauth2/v3/userinfo";

/// JWT claims stored in the session cookie.
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Claims {
    pub sub: String, // email
    pub name: String,
    pub picture: String,
    pub exp: usize,
    pub iat: usize,
}

/// Response from GET /api/auth/me.
#[derive(Debug, Serialize)]
pub struct AuthUserResponse {
    pub email: String,
    pub name: String,
    pub picture: String,
}

/// Google OAuth2 callback query params.
#[derive(Debug, Deserialize)]
pub struct OAuthCallbackParams {
    pub code: String,
    #[allow(dead_code)]
    pub state: Option<String>,
}

/// Google token exchange response.
#[derive(Debug, Deserialize)]
struct GoogleTokenResponse {
    access_token: String,
    #[allow(dead_code)]
    token_type: String,
    #[allow(dead_code)]
    expires_in: u64,
}

/// Google userinfo response.
#[derive(Debug, Deserialize)]
struct GoogleUserInfo {
    email: String,
    name: Option<String>,
    picture: Option<String>,
    email_verified: Option<bool>,
}

pub fn create_jwt(email: &str, name: &str, picture: &str) -> Result<String, StatusCode> {
    let env = ENVIRONMENT.get().expect("Environment not set");
    let now = chrono::Utc::now().timestamp() as usize;
    let expiry = now + (env.jwt_expiry_days as usize * 86400);

    let claims = Claims {
        sub: email.to_string(),
        name: name.to_string(),
        picture: picture.to_string(),
        exp: expiry,
        iat: now,
    };

    encode(
        &Header::default(),
        &claims,
        &EncodingKey::from_secret(env.jwt_secret.as_bytes()),
    )
    .map_err(|e| {
        error!("Failed to create JWT: {e}");
        StatusCode::INTERNAL_SERVER_ERROR
    })
}

pub fn validate_jwt(token: &str) -> Result<Claims, StatusCode> {
    let env = ENVIRONMENT.get().expect("Environment not set");

    decode::<Claims>(
        token,
        &DecodingKey::from_secret(env.jwt_secret.as_bytes()),
        &Validation::default(),
    )
    .map(|data| data.claims)
    .map_err(|_| StatusCode::UNAUTHORIZED)
}

/// Extracts and validates the session from cookies. Returns the user claims
/// or a 401 status if not authenticated.
pub fn extract_user(jar: &CookieJar) -> Result<Claims, StatusCode> {
    let cookie = jar
        .get(AUTH_COOKIE_NAME)
        .ok_or(StatusCode::UNAUTHORIZED)?;
    validate_jwt(cookie.value())
}

/// GET /api/auth/login — redirects the user to Google's consent screen.
pub async fn login_handler() -> Redirect {
    let env = ENVIRONMENT.get().expect("Environment not set");
    let callback_url = format!("{}/api/auth/callback", env.app_base_url);

    let state = uuid::Uuid::new_v4().to_string();

    let url = format!(
        "{}?client_id={}&redirect_uri={}&response_type=code&scope=openid%20email%20profile&access_type=online&state={}&prompt=select_account",
        GOOGLE_AUTH_URL,
        urlencoded(&env.google_client_id),
        urlencoded(&callback_url),
        urlencoded(&state),
    );

    Redirect::temporary(&url)
}

/// GET /api/auth/callback — handles the Google redirect after user consents.
pub async fn callback_handler(
    jar: CookieJar,
    Query(params): Query<OAuthCallbackParams>,
) -> Result<(CookieJar, Redirect), (StatusCode, String)> {
    let env = ENVIRONMENT.get().expect("Environment not set");
    let callback_url = format!("{}/api/auth/callback", env.app_base_url);

    // Exchange authorization code for access token
    let client = reqwest::Client::new();
    let token_response = client
        .post(GOOGLE_TOKEN_URL)
        .form(&[
            ("code", params.code.as_str()),
            ("client_id", env.google_client_id.as_str()),
            ("client_secret", env.google_client_secret.as_str()),
            ("redirect_uri", callback_url.as_str()),
            ("grant_type", "authorization_code"),
        ])
        .send()
        .await
        .map_err(|e| {
            error!("Token exchange request failed: {e}");
            (
                StatusCode::BAD_GATEWAY,
                "Failed to contact Google".to_string(),
            )
        })?;

    if !token_response.status().is_success() {
        let status = token_response.status();
        let body = token_response.text().await.unwrap_or_default();
        error!("Google token exchange failed ({status}): {body}");
        return Err((
            StatusCode::BAD_GATEWAY,
            "Google authentication failed".to_string(),
        ));
    }

    let tokens: GoogleTokenResponse = token_response.json().await.map_err(|e| {
        error!("Failed to parse Google token response: {e}");
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            "Invalid token response".to_string(),
        )
    })?;

    // Fetch user info
    let userinfo_response = client
        .get(GOOGLE_USERINFO_URL)
        .bearer_auth(&tokens.access_token)
        .send()
        .await
        .map_err(|e| {
            error!("Userinfo request failed: {e}");
            (
                StatusCode::BAD_GATEWAY,
                "Failed to fetch user info".to_string(),
            )
        })?;

    let user_info: GoogleUserInfo = userinfo_response.json().await.map_err(|e| {
        error!("Failed to parse userinfo response: {e}");
        (
            StatusCode::INTERNAL_SERVER_ERROR,
            "Invalid user info response".to_string(),
        )
    })?;

    if user_info.email_verified == Some(false) {
        warn!("Rejected login: email not verified for {}", user_info.email);
        return Err((
            StatusCode::FORBIDDEN,
            "Email address is not verified".to_string(),
        ));
    }

    // Verify against allowlist
    let email_lower = user_info.email.to_lowercase();
    if !env.allowed_emails.contains(&email_lower) {
        warn!(
            "Rejected login: {} is not in the allowed emails list",
            email_lower
        );
        return Err((
            StatusCode::FORBIDDEN,
            "Your account is not authorized to access this application".to_string(),
        ));
    }

    info!("Successful login for {}", email_lower);

    let name = user_info.name.unwrap_or_else(|| email_lower.clone());
    let picture = user_info.picture.unwrap_or_default();

    let token = create_jwt(&email_lower, &name, &picture).map_err(|s| {
        (s, "Failed to create session".to_string())
    })?;

    // Build a secure cookie
    let is_https = env.app_base_url.starts_with("https://");
    let mut cookie = Cookie::build((AUTH_COOKIE_NAME, token))
        .path("/")
        .http_only(true)
        .same_site(axum_extra::extract::cookie::SameSite::Lax)
        .max_age(time::Duration::days(env.jwt_expiry_days as i64));

    if is_https {
        cookie = cookie.secure(true);
    }

    let jar = jar.add(cookie.build());
    Ok((jar, Redirect::temporary("/")))
}

/// POST /api/auth/logout — clears the session cookie.
pub async fn logout_handler(jar: CookieJar) -> (CookieJar, Redirect) {
    let removal = Cookie::build(AUTH_COOKIE_NAME)
        .path("/")
        .max_age(time::Duration::ZERO)
        .build();
    let jar = jar.remove(removal);
    (jar, Redirect::temporary("/login"))
}

/// GET /api/auth/me — returns the current user's info, or 401.
pub async fn me_handler(jar: CookieJar) -> Result<Json<AuthUserResponse>, StatusCode> {
    let claims = extract_user(&jar)?;
    Ok(Json(AuthUserResponse {
        email: claims.sub,
        name: claims.name,
        picture: claims.picture,
    }))
}

fn urlencoded(s: &str) -> String {
    percent_encoding::utf8_percent_encode(s, percent_encoding::NON_ALPHANUMERIC).to_string()
}

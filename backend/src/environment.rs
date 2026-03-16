use std::{collections::HashSet, env, sync::OnceLock};

use chrono_tz::Tz;
use tracing::{error, info, warn};

const DEFAULT_BACKEND_BIND_HOST: &str = "127.0.0.1";
const DEFAULT_BACKEND_BIND_PORT: u16 = 8080;
const DEFAULT_UNIFI_SITE_ID: &str = "default";
const DEFAULT_ROLLING_VOUCHER_DURATION_MINUTES: u64 = 480;
const DEFAULT_VOUCHER_DURATION_MINUTES: u64 = 120;
const DEFAULT_CONFIG_FILE_PATH: &str = "/data/config.json";
const DEFAULT_JWT_EXPIRY_DAYS: u64 = 7;

pub static ENVIRONMENT: OnceLock<Environment> = OnceLock::new();

#[derive(Debug, Clone)]
pub struct Environment {
    // UniFi controller
    pub unifi_controller_url: String,
    pub unifi_site_id: String,
    pub unifi_api_key: String,

    // Server bind
    pub backend_bind_host: String,
    pub backend_bind_port: u16,

    // Voucher defaults
    pub rolling_voucher_duration_minutes: u64,
    pub default_voucher_duration_minutes: u64,

    // TLS
    pub unifi_has_valid_cert: bool,

    // Timezone
    pub timezone: Tz,

    // Google OAuth2
    pub google_client_id: String,
    pub google_client_secret: String,
    pub allowed_emails: HashSet<String>,
    pub app_base_url: String,

    // JWT
    pub jwt_secret: String,
    pub jwt_expiry_days: u64,

    // Config persistence
    pub config_file_path: String,
}

impl Environment {
    pub fn try_new() -> Result<Self, String> {
        #[cfg(feature = "dotenv")]
        dotenvy::dotenv().map_err(|e| format!("Failed to load .env file: {e}"))?;

        let unifi_controller_url: String =
            env::var("UNIFI_CONTROLLER_URL").map_err(|e| format!("UNIFI_CONTROLLER_URL: {e}"))?;

        if !unifi_controller_url.starts_with("http://")
            && !unifi_controller_url.starts_with("https://")
        {
            return Err("UNIFI_CONTROLLER_URL must start with http:// or https://".to_string());
        }

        let unifi_api_key: String =
            env::var("UNIFI_API_KEY").map_err(|e| format!("UNIFI_API_KEY: {e}"))?;
        let unifi_site_id: String =
            env::var("UNIFI_SITE_ID").unwrap_or(DEFAULT_UNIFI_SITE_ID.to_owned());

        let backend_bind_host: String =
            env::var("BACKEND_BIND_HOST").unwrap_or(DEFAULT_BACKEND_BIND_HOST.to_owned());
        let backend_bind_port: u16 = match env::var("BACKEND_BIND_PORT") {
            Ok(port_str) => port_str
                .parse()
                .map_err(|e| format!("Invalid BACKEND_BIND_PORT: {e}"))?,
            Err(_) => DEFAULT_BACKEND_BIND_PORT,
        };

        let rolling_voucher_duration_minutes = match env::var("ROLLING_VOUCHER_DURATION_MINUTES") {
            Ok(val) => val
                .parse()
                .map_err(|e| format!("Invalid ROLLING_VOUCHER_DURATION_MINUTES: {e}"))?,
            Err(_) => DEFAULT_ROLLING_VOUCHER_DURATION_MINUTES,
        };

        let default_voucher_duration_minutes = match env::var("DEFAULT_VOUCHER_DURATION_MINUTES") {
            Ok(val) => val
                .parse()
                .map_err(|e| format!("Invalid DEFAULT_VOUCHER_DURATION_MINUTES: {e}"))?,
            Err(_) => DEFAULT_VOUCHER_DURATION_MINUTES,
        };

        let unifi_has_valid_cert: bool = match env::var("UNIFI_HAS_VALID_CERT") {
            Ok(val) => {
                Self::parse_bool(&val).map_err(|e| format!("Invalid UNIFI_HAS_VALID_CERT: {e}"))?
            }
            Err(_) => true,
        };

        let timezone: Tz = match env::var("TIMEZONE") {
            Ok(s) => match s.parse() {
                Ok(tz) => {
                    info!("Using timezone: {}", s);
                    tz
                }
                Err(_) => {
                    error!("Using UTC, could not parse timezone: {}", s);
                    Tz::UTC
                }
            },
            Err(_) => {
                info!("TIMEZONE environment variable not set, defaulting to UTC");
                Tz::UTC
            }
        };

        // Google OAuth2
        let google_client_id =
            env::var("GOOGLE_CLIENT_ID").map_err(|e| format!("GOOGLE_CLIENT_ID: {e}"))?;
        let google_client_secret =
            env::var("GOOGLE_CLIENT_SECRET").map_err(|e| format!("GOOGLE_CLIENT_SECRET: {e}"))?;
        let app_base_url =
            env::var("APP_BASE_URL").map_err(|e| format!("APP_BASE_URL: {e}"))?;

        let allowed_emails: HashSet<String> = match env::var("ALLOWED_EMAILS") {
            Ok(val) => val
                .split(',')
                .map(|s| s.trim().to_lowercase())
                .filter(|s| !s.is_empty())
                .collect(),
            Err(_) => {
                warn!("ALLOWED_EMAILS not set — no users will be able to log in");
                HashSet::new()
            }
        };
        info!("Allowed emails: {:?}", allowed_emails);

        let jwt_secret =
            env::var("JWT_SECRET").map_err(|e| format!("JWT_SECRET: {e}"))?;
        let jwt_expiry_days = match env::var("JWT_EXPIRY_DAYS") {
            Ok(val) => val
                .parse()
                .map_err(|e| format!("Invalid JWT_EXPIRY_DAYS: {e}"))?,
            Err(_) => DEFAULT_JWT_EXPIRY_DAYS,
        };

        let config_file_path =
            env::var("CONFIG_FILE_PATH").unwrap_or(DEFAULT_CONFIG_FILE_PATH.to_owned());

        Ok(Self {
            unifi_controller_url,
            unifi_site_id,
            unifi_api_key,
            backend_bind_host,
            backend_bind_port,
            rolling_voucher_duration_minutes,
            default_voucher_duration_minutes,
            unifi_has_valid_cert,
            timezone,
            google_client_id,
            google_client_secret,
            allowed_emails,
            app_base_url,
            jwt_secret,
            jwt_expiry_days,
            config_file_path,
        })
    }

    fn parse_bool(s: &str) -> Result<bool, String> {
        match s.trim().to_lowercase().as_str() {
            "true" | "1" | "yes" => Ok(true),
            "false" | "0" | "no" => Ok(false),
            _ => Err(format!("Boolean value must be true or false, found: {s}")),
        }
    }
}

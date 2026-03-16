use serde::{Deserialize, Serialize};
use std::path::Path;
use std::sync::Arc;
use tokio::sync::RwLock;
use tracing::{error, info, warn};

use crate::environment::ENVIRONMENT;

/// Shared application configuration state.
pub type SharedConfig = Arc<RwLock<AppConfig>>;

/// A child-specific voucher preset (e.g., "Johnny - 2hr").
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ChildPreset {
    pub id: String,
    pub child_name: String,
    pub duration_minutes: u64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub data_limit_mb: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub download_limit_kbps: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub upload_limit_kbps: Option<u64>,
    pub guest_limit: u64,
}

/// A named voucher template (e.g., "Weekday", "Weekend").
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VoucherTemplate {
    pub id: String,
    pub template_name: String,
    pub duration_minutes: u64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub data_limit_mb: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub download_limit_kbps: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub upload_limit_kbps: Option<u64>,
    pub guest_limit: u64,
}

/// Top-level application configuration persisted to JSON.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppConfig {
    #[serde(default)]
    pub child_presets: Vec<ChildPreset>,
    #[serde(default)]
    pub voucher_templates: Vec<VoucherTemplate>,
    #[serde(default = "default_duration")]
    pub default_duration_minutes: u64,
}

fn default_duration() -> u64 {
    120
}

impl Default for AppConfig {
    fn default() -> Self {
        let env = ENVIRONMENT.get();
        let duration = env
            .map(|e| e.default_voucher_duration_minutes)
            .unwrap_or(120);

        Self {
            child_presets: Vec::new(),
            voucher_templates: Vec::new(),
            default_duration_minutes: duration,
        }
    }
}

/// Load config from disk, or return a default if the file doesn't exist.
pub fn load_config() -> AppConfig {
    let env = ENVIRONMENT.get().expect("Environment not set");
    let path = Path::new(&env.config_file_path);

    if !path.exists() {
        info!(
            "Config file not found at {}, using defaults",
            env.config_file_path
        );
        return AppConfig::default();
    }

    match std::fs::read_to_string(path) {
        Ok(contents) => match serde_json::from_str::<AppConfig>(&contents) {
            Ok(config) => {
                info!(
                    "Loaded config: {} child presets, {} templates",
                    config.child_presets.len(),
                    config.voucher_templates.len()
                );
                config
            }
            Err(e) => {
                error!("Failed to parse config file: {e}");
                warn!("Using default configuration");
                AppConfig::default()
            }
        },
        Err(e) => {
            error!("Failed to read config file: {e}");
            AppConfig::default()
        }
    }
}

/// Persist the current config to disk.
pub fn save_config(config: &AppConfig) -> Result<(), String> {
    let env = ENVIRONMENT.get().expect("Environment not set");
    let path = Path::new(&env.config_file_path);

    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create config directory: {e}"))?;
    }

    let json = serde_json::to_string_pretty(config)
        .map_err(|e| format!("Failed to serialize config: {e}"))?;

    std::fs::write(path, json).map_err(|e| format!("Failed to write config file: {e}"))?;

    info!("Config saved to {}", env.config_file_path);
    Ok(())
}

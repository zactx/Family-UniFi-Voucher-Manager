use axum::{
    extract::{Path, Query, State},
    http::{HeaderMap, StatusCode},
    response::Json,
};
use tracing::{debug, error, info};

use crate::{
    config::{self, AppConfig, ChildPreset, SharedConfig, VoucherTemplate},
    models::*,
    unifi_api::UNIFI_API,
};

const MAX_NAME_LENGTH: usize = 100;
const MAX_DURATION_MINUTES: u64 = 525_600; // 365 days

fn validate_name(name: &str, field: &str) -> Result<(), StatusCode> {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        error!("Validation failed: {} is empty", field);
        return Err(StatusCode::BAD_REQUEST);
    }
    if trimmed.len() > MAX_NAME_LENGTH {
        error!("Validation failed: {} exceeds {} chars", field, MAX_NAME_LENGTH);
        return Err(StatusCode::BAD_REQUEST);
    }
    Ok(())
}

fn validate_duration(minutes: u64) -> Result<(), StatusCode> {
    if minutes == 0 || minutes > MAX_DURATION_MINUTES {
        error!("Validation failed: duration {} out of range 1..{}", minutes, MAX_DURATION_MINUTES);
        return Err(StatusCode::BAD_REQUEST);
    }
    Ok(())
}

fn validate_guest_limit(limit: u64) -> Result<(), StatusCode> {
    if limit == 0 || limit > 10 {
        error!("Validation failed: guest limit {} out of range 1..10", limit);
        return Err(StatusCode::BAD_REQUEST);
    }
    Ok(())
}

// =============================================================================
// Voucher handlers
// =============================================================================

pub async fn get_vouchers_handler() -> Result<Json<GetVouchersResponse>, StatusCode> {
    debug!("Received request to get vouchers");
    let client = UNIFI_API.get().expect("UnifiAPI not initialized");
    match client.get_all_vouchers().await {
        Ok(response) => Ok(Json(response)),
        Err(e) => {
            error!("Failed to get vouchers: {}", e);
            Err(e)
        }
    }
}

pub async fn get_rolling_voucher_handler() -> Result<Json<Voucher>, StatusCode> {
    debug!("Received request to get rolling voucher");
    let client = UNIFI_API.get().expect("UnifiAPI not initialized");
    match client.get_rolling_voucher().await {
        Ok(Some(voucher)) => Ok(Json(voucher)),
        Ok(None) => Err(StatusCode::NOT_FOUND),
        Err(e) => {
            error!("Failed to get rolling voucher: {}", e);
            Err(e)
        }
    }
}

pub async fn get_newest_voucher_handler() -> Result<Json<Voucher>, StatusCode> {
    debug!("Received request to get newest voucher");
    let client = UNIFI_API.get().expect("UnifiAPI not initialized");
    match client.get_newest_voucher().await {
        Ok(voucher) => Ok(Json(voucher)),
        Err(e) => {
            error!("Failed to get newest voucher: {}", e);
            Err(e)
        }
    }
}

pub async fn get_voucher_details_handler(
    Query(params): Query<DetailsRequest>,
) -> Result<Json<Voucher>, StatusCode> {
    debug!("Received request to get voucher details");
    let client = UNIFI_API.get().expect("UnifiAPI not initialized");
    match client.get_voucher_details(params.id).await {
        Ok(voucher) => Ok(Json(voucher)),
        Err(e) => {
            error!("Failed to get voucher details: {}", e);
            Err(e)
        }
    }
}

pub async fn create_voucher_handler(
    Json(request): Json<CreateVoucherRequest>,
) -> Result<Json<CreateVoucherResponse>, StatusCode> {
    debug!("Received request to create voucher");
    let client = UNIFI_API.get().expect("UnifiAPI not initialized");
    match client.create_voucher(request.clone()).await {
        Ok(response) => Ok(Json(response)),
        Err(e) => {
            error!("Failed to create voucher: {}", e);
            Err(e)
        }
    }
}

pub async fn create_rolling_voucher_handler(
    headers: HeaderMap,
) -> Result<Json<Voucher>, StatusCode> {
    debug!("Received request to create voucher");

    let client = UNIFI_API.get().expect("UnifiAPI not initialized");

    if let Some(forwarded) = headers.get("x-forwarded-for") {
        if let Ok(ip) = forwarded.to_str() {
            debug!("Client IP from x-forwarded-for: {}", ip);

            if client.check_rolling_voucher_ip(ip).await? {
                info!("Rolling voucher already rotated for IP: {}", ip);
                return Err(StatusCode::FORBIDDEN);
            }

            match client.create_rolling_voucher(ip).await {
                Ok(response) => return Ok(Json(response)),
                Err(e) => {
                    error!("Failed to create rolling voucher: {}", e);
                    return Err(e);
                }
            }
        }
    }

    error!("Invalid x-forwarded-for header");
    Err(StatusCode::BAD_REQUEST)
}

pub async fn delete_selected_handler(
    Query(params): Query<DeleteRequest>,
) -> Result<Json<DeleteResponse>, StatusCode> {
    debug!("Received request to delete selected vouchers");
    let client = UNIFI_API.get().expect("UnifiAPI not initialized");
    let ids = params.ids.split(',').map(|s| s.to_string()).collect();
    match client.delete_vouchers_by_ids(ids).await {
        Ok(response) => Ok(Json(response)),
        Err(e) => {
            error!("Failed to delete selected vouchers: {}", e);
            Err(e)
        }
    }
}

pub async fn delete_expired_handler() -> Result<Json<DeleteResponse>, StatusCode> {
    debug!("Received request to delete expired vouchers");
    let client = UNIFI_API.get().expect("UnifiAPI not initialized");
    match client.delete_expired_vouchers().await {
        Ok(response) => Ok(Json(response)),
        Err(e) => {
            error!("Failed to delete expired vouchers: {}", e);
            Err(e)
        }
    }
}

pub async fn delete_expired_rolling_handler() -> Result<Json<DeleteResponse>, StatusCode> {
    debug!("Received request to delete expired rolling voucher");
    let client = UNIFI_API.get().expect("UnifiAPI not initialized");
    match client.delete_expired_rolling_vouchers().await {
        Ok(response) => Ok(Json(response)),
        Err(e) => {
            error!("Failed to delete expired rolling voucher: {}", e);
            Err(e)
        }
    }
}

pub async fn health_check_handler() -> Result<Json<HealthCheckResponse>, StatusCode> {
    debug!("Received health check request");
    let response = HealthCheckResponse {
        status: "ok".to_string(),
    };
    Ok(Json(response))
}

// =============================================================================
// Config: Child Presets
// =============================================================================

pub async fn get_presets_handler(
    State(config): State<SharedConfig>,
) -> Result<Json<Vec<ChildPreset>>, StatusCode> {
    let cfg = config.read().await;
    Ok(Json(cfg.child_presets.clone()))
}

pub async fn create_preset_handler(
    State(config): State<SharedConfig>,
    Json(mut preset): Json<ChildPreset>,
) -> Result<Json<ChildPreset>, StatusCode> {
    validate_name(&preset.child_name, "childName")?;
    validate_duration(preset.duration_minutes)?;
    validate_guest_limit(preset.guest_limit)?;
    preset.child_name = preset.child_name.trim().to_string();
    preset.id = uuid::Uuid::new_v4().to_string();
    let mut cfg = config.write().await;
    cfg.child_presets.push(preset.clone());
    persist_config(&cfg)?;
    info!("Created child preset: {} ({})", preset.child_name, preset.id);
    Ok(Json(preset))
}

pub async fn update_preset_handler(
    State(config): State<SharedConfig>,
    Path(id): Path<String>,
    Json(updated): Json<ChildPreset>,
) -> Result<Json<ChildPreset>, StatusCode> {
    validate_name(&updated.child_name, "childName")?;
    validate_duration(updated.duration_minutes)?;
    validate_guest_limit(updated.guest_limit)?;

    let mut cfg = config.write().await;
    let preset = cfg
        .child_presets
        .iter_mut()
        .find(|p| p.id == id)
        .ok_or(StatusCode::NOT_FOUND)?;

    preset.child_name = updated.child_name.trim().to_string();
    preset.duration_minutes = updated.duration_minutes;
    preset.data_limit_mb = updated.data_limit_mb;
    preset.download_limit_kbps = updated.download_limit_kbps;
    preset.upload_limit_kbps = updated.upload_limit_kbps;
    preset.guest_limit = updated.guest_limit;

    let result = preset.clone();
    persist_config(&cfg)?;
    info!("Updated child preset: {} ({})", result.child_name, id);
    Ok(Json(result))
}

pub async fn delete_preset_handler(
    State(config): State<SharedConfig>,
    Path(id): Path<String>,
) -> Result<Json<SuccessMessage>, StatusCode> {
    let mut cfg = config.write().await;
    let before = cfg.child_presets.len();
    cfg.child_presets.retain(|p| p.id != id);
    if cfg.child_presets.len() == before {
        return Err(StatusCode::NOT_FOUND);
    }
    persist_config(&cfg)?;
    info!("Deleted child preset: {}", id);
    Ok(Json(SuccessMessage {
        message: "Preset deleted".to_string(),
    }))
}

// =============================================================================
// Config: Voucher Templates
// =============================================================================

pub async fn get_templates_handler(
    State(config): State<SharedConfig>,
) -> Result<Json<Vec<VoucherTemplate>>, StatusCode> {
    let cfg = config.read().await;
    Ok(Json(cfg.voucher_templates.clone()))
}

pub async fn create_template_handler(
    State(config): State<SharedConfig>,
    Json(mut template): Json<VoucherTemplate>,
) -> Result<Json<VoucherTemplate>, StatusCode> {
    validate_name(&template.template_name, "templateName")?;
    validate_duration(template.duration_minutes)?;
    validate_guest_limit(template.guest_limit)?;
    template.template_name = template.template_name.trim().to_string();
    template.id = uuid::Uuid::new_v4().to_string();
    let mut cfg = config.write().await;
    cfg.voucher_templates.push(template.clone());
    persist_config(&cfg)?;
    info!(
        "Created voucher template: {} ({})",
        template.template_name, template.id
    );
    Ok(Json(template))
}

pub async fn update_template_handler(
    State(config): State<SharedConfig>,
    Path(id): Path<String>,
    Json(updated): Json<VoucherTemplate>,
) -> Result<Json<VoucherTemplate>, StatusCode> {
    validate_name(&updated.template_name, "templateName")?;
    validate_duration(updated.duration_minutes)?;
    validate_guest_limit(updated.guest_limit)?;

    let mut cfg = config.write().await;
    let template = cfg
        .voucher_templates
        .iter_mut()
        .find(|t| t.id == id)
        .ok_or(StatusCode::NOT_FOUND)?;

    template.template_name = updated.template_name.trim().to_string();
    template.duration_minutes = updated.duration_minutes;
    template.data_limit_mb = updated.data_limit_mb;
    template.download_limit_kbps = updated.download_limit_kbps;
    template.upload_limit_kbps = updated.upload_limit_kbps;
    template.guest_limit = updated.guest_limit;

    let result = template.clone();
    persist_config(&cfg)?;
    info!("Updated voucher template: {} ({})", result.template_name, id);
    Ok(Json(result))
}

pub async fn delete_template_handler(
    State(config): State<SharedConfig>,
    Path(id): Path<String>,
) -> Result<Json<SuccessMessage>, StatusCode> {
    let mut cfg = config.write().await;
    let before = cfg.voucher_templates.len();
    cfg.voucher_templates.retain(|t| t.id != id);
    if cfg.voucher_templates.len() == before {
        return Err(StatusCode::NOT_FOUND);
    }
    persist_config(&cfg)?;
    info!("Deleted voucher template: {}", id);
    Ok(Json(SuccessMessage {
        message: "Template deleted".to_string(),
    }))
}

// =============================================================================
// Config: Global Settings
// =============================================================================

#[derive(serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SettingsResponse {
    pub default_duration_minutes: u64,
}

pub async fn get_settings_handler(
    State(config): State<SharedConfig>,
) -> Result<Json<SettingsResponse>, StatusCode> {
    let cfg = config.read().await;
    Ok(Json(SettingsResponse {
        default_duration_minutes: cfg.default_duration_minutes,
    }))
}

pub async fn update_settings_handler(
    State(config): State<SharedConfig>,
    Json(settings): Json<SettingsResponse>,
) -> Result<Json<SettingsResponse>, StatusCode> {
    validate_duration(settings.default_duration_minutes)?;
    let mut cfg = config.write().await;
    cfg.default_duration_minutes = settings.default_duration_minutes;
    persist_config(&cfg)?;
    info!(
        "Updated default duration to {} minutes",
        settings.default_duration_minutes
    );
    Ok(Json(SettingsResponse {
        default_duration_minutes: cfg.default_duration_minutes,
    }))
}

// =============================================================================
// Helpers
// =============================================================================

fn persist_config(cfg: &AppConfig) -> Result<(), StatusCode> {
    config::save_config(cfg).map_err(|e| {
        error!("Failed to persist config: {e}");
        StatusCode::INTERNAL_SERVER_ERROR
    })
}

mod screens;

use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::mpsc::{Receiver, channel};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

use eframe::egui;
use egui::{
    Align, Align2, Color32, CornerRadius, FontData, FontDefinitions, FontFamily, Layout, Margin,
    Pos2, Rect, RichText, Stroke, TextureHandle, Vec2,
};
use serde::Deserialize;
use serde_json::Value;

const API_BASE: &str = "https://xlightcode.vercel.app";
const APP_VERSION: &str = "dev-0.02";

// Material 3 dark tonal palet (web ile ayni tokenlar)
const SURFACE: Color32 = Color32::from_rgb(0x11, 0x13, 0x1f);
const SURFACE_CONTAINER_LOWEST: Color32 = Color32::from_rgb(0x08, 0x0a, 0x12);
const SURFACE_CONTAINER_LOW: Color32 = Color32::from_rgb(0x14, 0x16, 0x24);
const SURFACE_CONTAINER: Color32 = Color32::from_rgb(0x19, 0x1c, 0x2c);
const SURFACE_CONTAINER_HIGH: Color32 = Color32::from_rgb(0x23, 0x26, 0x39);
const SURFACE_CONTAINER_HIGHEST: Color32 = Color32::from_rgb(0x2e, 0x32, 0x47);
const PRIMARY: Color32 = Color32::from_rgb(0xb9, 0xc6, 0xff);
const ON_PRIMARY: Color32 = Color32::from_rgb(0x00, 0x21, 0x8a);
const ON_PRIMARY_CONTAINER: Color32 = Color32::from_rgb(0xdd, 0xe4, 0xff);
const PRIMARY_CONTAINER: Color32 = Color32::from_rgb(0x29, 0x3f, 0xa3);
const ON_SURFACE: Color32 = Color32::from_rgb(0xe4, 0xe6, 0xf2);
const ON_SURFACE_VARIANT: Color32 = Color32::from_rgb(0xc4, 0xc6, 0xd8);
const OUTLINE_VARIANT_50: Color32 = Color32::from_rgb(0x33, 0x35, 0x47);
const ERROR_CONTAINER: Color32 = Color32::from_rgb(0x93, 0x00, 0x0a);
const ON_ERROR_CONTAINER: Color32 = Color32::from_rgb(0xff, 0xda, 0xd6);
const ERROR_LIGHT: Color32 = Color32::from_rgb(0xff, 0xb4, 0xab);

const ALIGN_CENTER_CENTER: egui::Align2 = egui::Align2::CENTER_CENTER;

#[derive(Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct ApiAuthor {
    username: String,
    global_name: Option<String>,
    #[allow(dead_code)]
    avatar_url: String,
}

#[derive(Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct ApiPost {
    #[allow(dead_code)]
    id: String,
    slug: String,
    title: String,
    #[serde(default)]
    description: String,
    script_type: String,
    #[serde(default)]
    status: String,
    views: i64,
    like_count: i64,
    #[serde(default)]
    liked: bool,
    file_count: i64,
    created_at: String,
    author: ApiAuthor,
}

#[derive(Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct ApiFile {
    filename: String,
    content: String,
}

#[derive(Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct ApiVariable {
    variable: String,
    value: String,
}

#[derive(Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct ApiComment {
    id: String,
    content: String,
    created_at: String,
    author: ApiAuthor,
    can_delete: bool,
}

#[derive(Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct ApiCommentThread {
    id: String,
    content: String,
    created_at: String,
    author: ApiAuthor,
    can_delete: bool,
    current_user_replied: bool,
    replies: Vec<ApiComment>,
}

#[derive(Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct ApiDetail {
    id: String,
    title: String,
    description: String,
    script_type: String,
    views: i64,
    like_count: i64,
    #[serde(default)]
    liked: bool,
    created_at: String,
    author: ApiAuthor,
    files: Vec<ApiFile>,
    variables: Vec<ApiVariable>,
    likers: Vec<ApiAuthor>,
    #[serde(default)]
    comment_count: i64,
    #[serde(default)]
    comments: Vec<ApiCommentThread>,
    #[serde(default)]
    current_user_has_commented: bool,
}

#[derive(Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct MeUser {
    #[allow(dead_code)]
    id: String,
    username: String,
    global_name: Option<String>,
    #[allow(dead_code)]
    avatar_url: String,
    role: String,
    can_share: bool,
    #[allow(dead_code)]
    created_at: String,
}

#[derive(Deserialize, Clone, Default)]
#[serde(rename_all = "camelCase")]
struct MeStats {
    post_count: i64,
    published_count: i64,
    total_views: i64,
    total_likes: i64,
}

#[derive(Deserialize, Clone)]
struct MeResponse {
    user: MeUser,
    stats: MeStats,
}

#[derive(Deserialize, Clone)]
struct LoginResponse {
    token: String,
    user: MeUser,
}

#[derive(Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct LikeResponse {
    liked: bool,
    like_count: i64,
}

#[derive(Deserialize, Clone)]
struct CreatePostResponse {
    #[allow(dead_code)]
    id: String,
    slug: String,
}

#[derive(Deserialize, Clone)]
struct OkResponse {
    #[allow(dead_code)]
    ok: bool,
}

#[derive(Deserialize, Clone, Default)]
#[serde(rename_all = "camelCase")]
struct ProfileStats {
    published_count: i64,
    total_views: i64,
    total_likes: i64,
}

#[derive(Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct ApiProfile {
    username: String,
    global_name: Option<String>,
    #[allow(dead_code)]
    avatar_url: String,
    role: String,
    created_at: String,
    stats: ProfileStats,
    posts: Vec<ApiPost>,
}

#[derive(Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct AdminUser {
    id: String,
    username: String,
    global_name: Option<String>,
    #[allow(dead_code)]
    avatar_url: String,
    role: String,
    can_share: bool,
    #[allow(dead_code)]
    created_at: String,
    post_count: i64,
}

#[derive(Clone)]
struct ShareFileRow {
    filename: String,
    content: String,
}

#[derive(PartialEq, Clone, Copy)]
enum Screen {
    Home,
    Detail,
    Login,
    Account,
    MyPosts,
    ShareForm,
    Profile,
    Admin,
}

#[derive(PartialEq, Clone, Copy)]
enum NavTab {
    Home,
    MyPosts,
    Share,
    Account,
    Admin,
}

pub struct LightcodeApp {
    screen: Screen,
    search: String,
    home_type_idx: usize,
    home_sort_idx: usize,
    posts: Option<Vec<ApiPost>>,
    posts_error: Option<String>,
    posts_loading: bool,
    posts_rx: Option<Receiver<Result<Vec<ApiPost>, String>>>,
    detail: Option<ApiDetail>,
    detail_error: Option<String>,
    detail_loading: bool,
    detail_rx: Option<Receiver<Result<ApiDetail, String>>>,
    detail_slug: Option<String>,
    selected_file: usize,
    logo: Option<TextureHandle>,
    last_repaint: Instant,

    data_dir: Option<String>,
    token: Option<String>,
    current_user: Option<MeUser>,
    me_stats: Option<MeStats>,
    me_error: Option<String>,
    me_rx: Option<Receiver<Result<MeResponse, String>>>,
    me_loading: bool,

    login_code_input: String,
    login_error: Option<String>,
    login_rx: Option<Receiver<Result<LoginResponse, String>>>,
    login_loading: bool,

    show_likers: bool,
    like_pressed_since: Option<Instant>,
    suppress_like_click: bool,
    like_rx: Option<Receiver<Result<LikeResponse, String>>>,
    like_backup: Option<(bool, i64)>,

    top_comment_draft: String,
    reply_to: Option<String>,
    reply_draft: String,
    comment_error: Option<String>,
    comment_rx: Option<Receiver<Result<Value, String>>>,
    comment_loading: bool,
    delete_comment_rx: Option<Receiver<Result<Value, String>>>,
    confirm_delete_comment: Option<String>,

    my_posts: Option<Vec<ApiPost>>,
    my_posts_error: Option<String>,
    my_posts_loading: bool,
    my_posts_rx: Option<Receiver<Result<Vec<ApiPost>, String>>>,
    confirm_delete_post: Option<String>,
    delete_post_rx: Option<Receiver<Result<OkResponse, String>>>,
    edit_detail_rx: Option<Receiver<Result<ApiDetail, String>>>,

    form_title: String,
    form_desc: String,
    form_script_idx: usize,
    form_files: Vec<ShareFileRow>,
    form_vars: Vec<(String, String)>,
    editing_post_id: Option<String>,
    share_error: Option<String>,
    share_loading: bool,
    share_rx: Option<Receiver<Result<CreatePostResponse, String>>>,

    profile: Option<ApiProfile>,
    profile_error: Option<String>,
    profile_loading: bool,
    profile_rx: Option<Receiver<Result<ApiProfile, String>>>,

    admin_tab_users: bool,
    admin_users: Option<Vec<AdminUser>>,
    admin_users_loading: bool,
    admin_users_rx: Option<Receiver<Result<Vec<AdminUser>, String>>>,
    admin_posts: Option<Vec<ApiPost>>,
    admin_posts_loading: bool,
    admin_posts_rx: Option<Receiver<Result<Vec<ApiPost>, String>>>,
    admin_error: Option<String>,
    admin_action_rx: Option<Receiver<Result<Value, String>>>,
    confirm_delete_admin_post: Option<String>,

    confirm_delete_account: bool,
    logout_rx: Option<Receiver<Result<Value, String>>>,
    delete_account_rx: Option<Receiver<Result<Value, String>>>,
}

fn http_json<T>(method: &str, url: &str, token: Option<&str>, body: Option<Value>) -> Result<T, String>
where
    T: serde::de::DeserializeOwned,
{
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(20))
        .build();
    let mut req = agent.request(method, url);
    if let Some(t) = token {
        req = req.set("Authorization", &format!("Bearer {t}"));
    }
    let result = if let Some(b) = body {
        req.send_json(b)
    } else {
        req.call()
    };
    match result {
        Ok(resp) => {
            let text = resp
                .into_string()
                .map_err(|e| format!("Yanıt okunamadı: {e}"))?;
            if text.trim().is_empty() {
                let empty: T = serde_json::from_str("{}")
                    .map_err(|e| format!("Yanıt okunamadı: {e}"))?;
                return Ok(empty);
            }
            serde_json::from_str::<T>(&text).map_err(|e| format!("Veri okunamadı: {e}"))
        }
        Err(ureq::Error::Status(code, resp)) => {
            let text = resp.into_string().unwrap_or_default();
            if let Ok(v) = serde_json::from_str::<Value>(&text) {
                if let Some(m) = v.get("error").and_then(|x| x.as_str()) {
                    return Err(m.to_string());
                }
            }
            Err(format!("Sunucu hatası (HTTP {code})"))
        }
        Err(e) => Err(format!("Bağlantı hatası: {e}")),
    }
}

fn percent_encode(input: &str) -> String {
    let mut out = String::new();
    for byte in input.bytes() {
        match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(byte as char)
            }
            _ => out.push_str(&format!("%{byte:02X}")),
        }
    }
    out
}

fn spawn_req<T, F>(ctx: &egui::Context, job: F) -> Receiver<Result<T, String>>
where
    T: Send + 'static,
    F: FnOnce() -> Result<T, String> + Send + 'static,
{
    let (tx, rx) = channel();
    let ctx = ctx.clone();
    std::thread::spawn(move || {
        let _ = tx.send(job());
        ctx.request_repaint();
    });
    rx
}

fn script_label(value: &str) -> &str {
    match value {
        "bdscript2" => "BDScript 2",
        "bdscript-unstable" => "BDScript Unstable",
        _ => "BDScript",
    }
}

fn script_value(idx: usize) -> &'static str {
    match idx {
        1 => "bdscript2",
        2 => "bdscript-unstable",
        _ => "bdscript",
    }
}

fn script_index(value: &str) -> usize {
    match value {
        "bdscript2" => 1,
        "bdscript-unstable" => 2,
        _ => 0,
    }
}

fn display_name(author: &ApiAuthor) -> &str {
    author.global_name.as_deref().unwrap_or(&author.username)
}

fn me_display_name(user: &MeUser) -> &str {
    user.global_name.as_deref().unwrap_or(&user.username)
}

fn initials_avatar(ui: &mut egui::Ui, name: &str, size: f32, bg: Color32, fg: Color32) {
    let rect = ui
        .allocate_response(Vec2::splat(size), egui::Sense::hover())
        .rect;
    let center = rect.center();
    ui.painter().circle_filled(center, size / 2.0, bg);
    let initial = name
        .chars()
        .next()
        .unwrap_or('L')
        .to_uppercase()
        .to_string();
    ui.painter().text(
        center,
        ALIGN_CENTER_CENTER,
        initial,
        egui::FontId::proportional(size * 0.45),
        fg,
    );
}

fn mtext(text: &str, size: f32, color: Color32) -> RichText {
    RichText::new(text.to_string())
        .font(egui::FontId::new(
            size,
            FontFamily::Name("sans_medium".into()),
        ))
        .color(color)
}

fn btext(text: &str, size: f32, color: Color32) -> RichText {
    RichText::new(text.to_string())
        .font(egui::FontId::new(
            size,
            FontFamily::Name("sans_bold".into()),
        ))
        .color(color)
}

fn avatar_cache() -> &'static Mutex<HashMap<String, Option<TextureHandle>>> {
    static CACHE: OnceLock<Mutex<HashMap<String, Option<TextureHandle>>>> = OnceLock::new();
    CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

fn avatar_pending() -> &'static Mutex<HashMap<String, Receiver<Result<Vec<u8>, String>>>> {
    static PENDING: OnceLock<Mutex<HashMap<String, Receiver<Result<Vec<u8>, String>>>>> =
        OnceLock::new();
    PENDING.get_or_init(|| Mutex::new(HashMap::new()))
}

fn draw_circle_image(ui: &egui::Ui, texture_id: egui::TextureId, rect: Rect) {
    let center = rect.center();
    let r = rect.width().min(rect.height()) / 2.0;
    let mut mesh = egui::epaint::Mesh::with_texture(texture_id);
    mesh.vertices.push(egui::epaint::Vertex {
        pos: center,
        uv: Pos2::new(0.5, 0.5),
        color: Color32::WHITE,
    });
    let segs = 28;
    for i in 0..=segs {
        let a = i as f32 / segs as f32 * std::f32::consts::TAU;
        let dir = Vec2::new(a.cos(), a.sin());
        mesh.vertices.push(egui::epaint::Vertex {
            pos: center + dir * r,
            uv: Pos2::new(0.5, 0.5) + dir * 0.5,
            color: Color32::WHITE,
        });
    }
    for i in 1..=segs {
        mesh.indices.push(0);
        mesh.indices.push(i);
        mesh.indices.push(i + 1);
    }
    ui.painter()
        .add(egui::Shape::Mesh(std::sync::Arc::new(mesh)));
}

fn avatar_from_url(ui: &mut egui::Ui, url: &str, name: &str, size: f32) {
    if !url.is_empty() {
        let mut completed: Option<Option<TextureHandle>> = None;
        let mut remove_pending = false;
        {
            let pending = avatar_pending().lock().unwrap();
            if let Some(rx) = pending.get(url) {
                match rx.try_recv() {
                    Ok(Ok(bytes)) => {
                        if let Ok(img) = image::load_from_memory(&bytes) {
                            let img = img.to_rgba8();
                            let (w, h) = (img.width() as usize, img.height() as usize);
                            let tex = ui.ctx().load_texture(
                                "avatar",
                                egui::ColorImage::from_rgba_unmultiplied([w, h], img.as_raw()),
                                egui::TextureOptions::LINEAR,
                            );
                            completed = Some(Some(tex));
                        } else {
                            completed = Some(None);
                        }
                        remove_pending = true;
                    }
                    Ok(Err(_)) => {
                        completed = Some(None);
                        remove_pending = true;
                    }
                    Err(std::sync::mpsc::TryRecvError::Disconnected) => {
                        completed = Some(None);
                        remove_pending = true;
                    }
                    Err(_) => {}
                }
            }
        }
        if remove_pending {
            avatar_pending().lock().unwrap().remove(url);
            if let Some(v) = completed {
                avatar_cache()
                    .lock()
                    .unwrap()
                    .insert(url.to_string(), v);
            }
        }
        let cached_tex_id = {
            let cache = avatar_cache().lock().unwrap();
            cache.get(url).and_then(|o| o.as_ref().map(|t| t.id()))
        };
        if let Some(tex_id) = cached_tex_id {
            let rect = ui
                .allocate_response(Vec2::splat(size), egui::Sense::hover())
                .rect;
            draw_circle_image(ui, tex_id, rect);
            return;
        }
        let in_cache = avatar_cache().lock().unwrap().contains_key(url);
        if !in_cache {
            let pending_exists = avatar_pending().lock().unwrap().contains_key(url);
            if !pending_exists {
                let (tx, rx) = channel();
                avatar_pending()
                    .lock()
                    .unwrap()
                    .insert(url.to_string(), rx);
                let url_owned = url.to_string();
                std::thread::spawn(move || {
                    use std::io::Read as _;
                    let result = (|| -> Result<Vec<u8>, String> {
                        let agent = ureq::AgentBuilder::new()
                            .timeout(Duration::from_secs(15))
                            .build();
                        let mut resp = agent
                            .get(&url_owned)
                            .call()
                            .map_err(|e| e.to_string())?;
                        let mut buf = Vec::new();
                        resp.into_reader()
                            .read_to_end(&mut buf)
                            .map_err(|e| e.to_string())?;
                        Ok(buf)
                    })();
                    let _ = tx.send(result);
                });
                ui.ctx().request_repaint_after(Duration::from_millis(400));
            }
        }
    }
    initials_avatar(ui, name, size, PRIMARY_CONTAINER, ON_PRIMARY_CONTAINER);
}

fn avatar(ui: &mut egui::Ui, author: &ApiAuthor, size: f32) {
    avatar_from_url(ui, &author.avatar_url, display_name(author), size);
}

fn cubic_point(p0: Pos2, p1: Pos2, p2: Pos2, p3: Pos2, t: f32) -> Pos2 {
    let u = 1.0 - t;
    let a = u * u * u;
    let b = 3.0 * u * u * t;
    let c = 3.0 * u * t * t;
    let d = t * t * t;
    Pos2::new(
        p0.x * a + p1.x * b + p2.x * c + p3.x * d,
        p0.y * a + p1.y * b + p2.y * c + p3.y * d,
    )
}

fn draw_heart(ui: &egui::Ui, center: Pos2, size: f32, color: Color32) {
    let s = size / 2.0;
    let p = |x: f32, y: f32| Pos2::new(center.x + x * s, center.y + y * s);
    let segments: [[Pos2; 4]; 4] = [
        [p(0.0, 0.85), p(-0.85, 0.30), p(-0.80, -0.65), p(-0.35, -0.62)],
        [p(-0.35, -0.62), p(-0.10, -0.60), p(0.0, -0.25), p(0.0, -0.38)],
        [p(0.0, -0.38), p(0.0, -0.25), p(0.10, -0.60), p(0.35, -0.62)],
        [p(0.35, -0.62), p(0.80, -0.65), p(0.85, 0.30), p(0.0, 0.85)],
    ];
    let mut points: Vec<Pos2> = Vec::new();
    for (si, seg) in segments.iter().enumerate() {
        let steps = 12;
        for i in 0..=steps {
            if si > 0 && i == 0 {
                continue;
            }
            let t = i as f32 / steps as f32;
            points.push(cubic_point(seg[0], seg[1], seg[2], seg[3], t));
        }
    }
    ui.painter().add(egui::Shape::Path(egui::epaint::PathShape {
        points,
        closed: true,
        fill: color,
        stroke: Stroke::NONE.into(),
    }));
}

fn logo_image(ui: &mut egui::Ui, logo: &Option<TextureHandle>, size: f32) {
    let rect = ui
        .allocate_response(Vec2::splat(size), egui::Sense::hover())
        .rect;
    if let Some(texture) = logo {
        ui.painter().image(
            texture.id(),
            rect,
            Rect::from_min_max(Pos2::ZERO, Pos2::new(1.0, 1.0)),
            Color32::WHITE,
        );
    } else {
        ui.painter()
            .circle_filled(rect.center(), size / 2.0, PRIMARY_CONTAINER);
    }
}

fn card_frame() -> egui::Frame {
    egui::Frame::new()
        .fill(SURFACE_CONTAINER_LOW)
        .stroke(Stroke::new(1.0, OUTLINE_VARIANT_50))
        .corner_radius(CornerRadius::same(24))
        .inner_margin(Margin::same(20))
}

fn pill_chip(
    ui: &mut egui::Ui,
    label: &str,
    selected: bool,
    selected_fill: Color32,
    selected_fg: Color32,
) -> egui::Response {
    let galley = ui.painter().layout_no_wrap(
        label.to_string(),
        egui::FontId::proportional(14.0),
        ON_SURFACE,
    );
    let w = galley.size().x + 34.0;
    let resp = ui.allocate_response(Vec2::new(w, 38.0), egui::Sense::click());
    let rect = resp.rect;
    if selected {
        ui.painter()
            .rect_filled(rect, CornerRadius::same(19), selected_fill);
    } else {
        ui.painter().add(egui::Shape::rect_stroke(
            rect,
            CornerRadius::same(19),
            Stroke::new(1.0, OUTLINE_VARIANT_50),
            egui::StrokeKind::Inside,
        ));
    }
    ui.painter().text(
        rect.center(),
        ALIGN_CENTER_CENTER,
        label.to_string(),
        egui::FontId::new(14.0, FontFamily::Name("sans_medium".into())),
        if selected { selected_fg } else { ON_SURFACE_VARIANT },
    );
    resp
}

#[derive(Clone, Copy, PartialEq)]
enum NavIcon {
    Home,
    Code,
    Plus,
    Person,
    Shield,
}

fn seg(ui: &egui::Ui, a: Pos2, b: Pos2, color: Color32) {
    ui.painter().line_segment([a, b], Stroke::new(2.0, color));
}

fn draw_nav_icon(ui: &egui::Ui, kind: NavIcon, c: Pos2, color: Color32) {
    match kind {
        NavIcon::Home => {
            seg(ui, Pos2::new(c.x - 9.0, c.y - 1.0), Pos2::new(c.x, c.y - 9.0), color);
            seg(ui, Pos2::new(c.x, c.y - 9.0), Pos2::new(c.x + 9.0, c.y - 1.0), color);
            seg(ui, Pos2::new(c.x - 6.0, c.y - 3.0), Pos2::new(c.x - 6.0, c.y + 8.0), color);
            seg(ui, Pos2::new(c.x + 6.0, c.y - 3.0), Pos2::new(c.x + 6.0, c.y + 8.0), color);
            seg(ui, Pos2::new(c.x - 6.0, c.y + 8.0), Pos2::new(c.x + 6.0, c.y + 8.0), color);
        }
        NavIcon::Code => {
            seg(ui, Pos2::new(c.x - 7.0, c.y - 5.0), Pos2::new(c.x - 3.0, c.y), color);
            seg(ui, Pos2::new(c.x - 3.0, c.y), Pos2::new(c.x - 7.0, c.y + 5.0), color);
            seg(ui, Pos2::new(c.x + 7.0, c.y - 5.0), Pos2::new(c.x + 3.0, c.y), color);
            seg(ui, Pos2::new(c.x + 3.0, c.y), Pos2::new(c.x + 7.0, c.y + 5.0), color);
            seg(ui, Pos2::new(c.x + 2.5, c.y - 7.0), Pos2::new(c.x - 2.5, c.y + 7.0), color);
        }
        NavIcon::Plus => {
            seg(ui, Pos2::new(c.x - 8.0, c.y), Pos2::new(c.x + 8.0, c.y), color);
            seg(ui, Pos2::new(c.x, c.y - 8.0), Pos2::new(c.x, c.y + 8.0), color);
        }
        NavIcon::Person => {
            ui.painter()
                .circle_filled(Pos2::new(c.x, c.y - 4.0), 4.0, color);
            ui.painter().rect_filled(
                Rect::from_min_max(Pos2::new(c.x - 8.0, c.y + 2.0), Pos2::new(c.x + 8.0, c.y + 9.0)),
                CornerRadius::same(4),
                color,
            );
        }
        NavIcon::Shield => {
            let pts = [
                Pos2::new(c.x, c.y - 9.0),
                Pos2::new(c.x + 8.0, c.y - 6.0),
                Pos2::new(c.x + 8.0, c.y + 2.0),
                Pos2::new(c.x, c.y + 9.0),
                Pos2::new(c.x - 8.0, c.y + 2.0),
                Pos2::new(c.x - 8.0, c.y - 6.0),
            ];
            for i in 0..pts.len() {
                seg(ui, pts[i], pts[(i + 1) % pts.len()], color);
            }
        }
    }
}

fn bottom_nav(ui: &mut egui::Ui, current: NavTab, show_admin: bool, clicked: &mut Option<NavTab>) {
    let mut items: Vec<(NavTab, &str, NavIcon)> = vec![
        (NavTab::Home, "Ana Sayfa", NavIcon::Home),
        (NavTab::MyPosts, "Kodlarım", NavIcon::Code),
        (NavTab::Share, "Paylaş", NavIcon::Plus),
        (NavTab::Account, "Hesabım", NavIcon::Person),
    ];
    if show_admin {
        items.push((NavTab::Admin, "Yönetim", NavIcon::Shield));
    }
    let total = ui.available_width();
    let w = total / items.len() as f32;
    ui.horizontal(|ui| {
        ui.spacing_mut().item_spacing = Vec2::ZERO;
        for (tab, label, icon) in items {
            let selected = current == tab;
            let resp = ui.allocate_response(Vec2::new(w, 58.0), egui::Sense::click());
            let rect = resp.rect;
            let cx = rect.center().x;
            if selected {
                ui.painter().rect_filled(
                    Rect::from_min_max(
                        Pos2::new(cx - 26.0, rect.top() + 4.0),
                        Pos2::new(cx + 26.0, rect.top() + 30.0),
                    ),
                    CornerRadius::same(13),
                    PRIMARY_CONTAINER,
                );
            }
            let icon_color = if selected { ON_PRIMARY_CONTAINER } else { ON_SURFACE_VARIANT };
            draw_nav_icon(ui, icon, Pos2::new(cx, rect.top() + 17.0), icon_color);
            ui.painter().text(
                Pos2::new(cx, rect.bottom() - 8.0),
                ALIGN_CENTER_CENTER,
                label,
                egui::FontId::proportional(11.0),
                if selected { PRIMARY } else { ON_SURFACE_VARIANT },
            );
            if resp.clicked() {
                *clicked = Some(tab);
            }
        }
    });
}

impl LightcodeApp {
    pub fn new(cc: &eframe::CreationContext<'_>) -> Self {
        Self::new_inner(cc, None)
    }

    pub fn new_with_dir(cc: &eframe::CreationContext<'_>, data_dir: Option<String>) -> Self {
        Self::new_inner(cc, data_dir)
    }

    fn new_inner(cc: &eframe::CreationContext<'_>, data_dir: Option<String>) -> Self {
        let mut fonts = FontDefinitions::default();
        fonts.font_data.insert(
            "google_sans".to_owned(),
            FontData::from_static(include_bytes!("../../src/app/fonts/googlesans-regular.ttf"))
                .into(),
        );
        fonts.font_data.insert(
            "google_sans_medium".to_owned(),
            FontData::from_static(include_bytes!("../../src/app/fonts/googlesans-medium.ttf"))
                .into(),
        );
        fonts.font_data.insert(
            "google_sans_bold".to_owned(),
            FontData::from_static(include_bytes!("../../src/app/fonts/googlesans-bold.ttf"))
                .into(),
        );
        fonts
            .families
            .entry(FontFamily::Proportional)
            .or_default()
            .insert(0, "google_sans".into());
        fonts.families.insert(
            FontFamily::Name("sans_medium".into()),
            vec!["google_sans_medium".into()],
        );
        fonts.families.insert(
            FontFamily::Name("sans_bold".into()),
            vec!["google_sans_bold".into()],
        );
        cc.egui_ctx.set_fonts(fonts);

        let mut visuals = egui::Visuals::dark();
        visuals.panel_fill = SURFACE;
        visuals.window_fill = SURFACE_CONTAINER_HIGH;
        visuals.extreme_bg_color = SURFACE_CONTAINER_LOWEST;
        visuals.faint_bg_color = SURFACE_CONTAINER;
        visuals.hyperlink_color = PRIMARY;
        visuals.selection.bg_fill = PRIMARY_CONTAINER;
        visuals.selection.stroke = Stroke::new(1.0, ON_PRIMARY_CONTAINER);
        visuals.override_text_color = Some(ON_SURFACE);
        visuals.widgets.noninteractive.bg_fill = SURFACE_CONTAINER_LOW;
        visuals.widgets.noninteractive.fg_stroke = Stroke::new(1.0, ON_SURFACE_VARIANT);
        visuals.widgets.inactive.bg_fill = SURFACE_CONTAINER_HIGH;
        visuals.widgets.inactive.fg_stroke = Stroke::new(1.0, ON_SURFACE);
        visuals.widgets.hovered.bg_fill = SURFACE_CONTAINER_HIGHEST;
        visuals.widgets.hovered.fg_stroke = Stroke::new(1.0, ON_SURFACE);
        visuals.widgets.active.bg_fill = PRIMARY_CONTAINER;
        visuals.widgets.active.fg_stroke = Stroke::new(1.0, ON_PRIMARY_CONTAINER);
        cc.egui_ctx.set_visuals(visuals);

        let logo = match image::load_from_memory(include_bytes!("../../public/logo.png")) {
            Ok(img) => {
                let img = img.to_rgba8();
                let (w, h) = (img.width() as usize, img.height() as usize);
                let color_image = egui::ColorImage::from_rgba_unmultiplied([w, h], img.as_raw());
                Some(cc.egui_ctx.load_texture(
                    "logo",
                    color_image,
                    egui::TextureOptions::LINEAR,
                ))
            }
            Err(_) => None,
        };

        let token = data_dir.as_ref().and_then(|dir| {
            let path = PathBuf::from(dir).join("session_token.txt");
            std::fs::read_to_string(path)
                .ok()
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
        });

        Self {
            screen: Screen::Home,
            search: String::new(),
            home_type_idx: 0,
            home_sort_idx: 0,
            posts: None,
            posts_error: None,
            posts_loading: false,
            posts_rx: None,
            detail: None,
            detail_error: None,
            detail_loading: false,
            detail_rx: None,
            detail_slug: None,
            selected_file: 0,
            logo,
            last_repaint: Instant::now(),
            data_dir,
            token,
            current_user: None,
            me_stats: None,
            me_error: None,
            me_rx: None,
            me_loading: false,
            login_code_input: String::new(),
            login_error: None,
            login_rx: None,
            login_loading: false,
            show_likers: false,
            like_pressed_since: None,
            suppress_like_click: false,
            like_rx: None,
            like_backup: None,
            top_comment_draft: String::new(),
            reply_to: None,
            reply_draft: String::new(),
            comment_error: None,
            comment_rx: None,
            comment_loading: false,
            delete_comment_rx: None,
            confirm_delete_comment: None,
            my_posts: None,
            my_posts_error: None,
            my_posts_loading: false,
            my_posts_rx: None,
            confirm_delete_post: None,
            delete_post_rx: None,
            edit_detail_rx: None,
            form_title: String::new(),
            form_desc: String::new(),
            form_script_idx: 0,
            form_files: vec![ShareFileRow {
                filename: "main.bds".to_string(),
                content: String::new(),
            }],
            form_vars: Vec::new(),
            editing_post_id: None,
            share_error: None,
            share_loading: false,
            share_rx: None,
            profile: None,
            profile_error: None,
            profile_loading: false,
            profile_rx: None,
            admin_tab_users: true,
            admin_users: None,
            admin_users_loading: false,
            admin_users_rx: None,
            admin_posts: None,
            admin_posts_loading: false,
            admin_posts_rx: None,
            admin_error: None,
            admin_action_rx: None,
            confirm_delete_admin_post: None,
            confirm_delete_account: false,
            logout_rx: None,
            delete_account_rx: None,
        }
    }

    fn token_path(&self) -> Option<PathBuf> {
        self.data_dir
            .as_ref()
            .map(|d| PathBuf::from(d).join("session_token.txt"))
    }

    fn save_token_file(&self) {
        if let (Some(path), Some(token)) = (self.token_path(), &self.token) {
            let _ = std::fs::write(path, token);
        }
    }

    fn clear_token_file(&self) {
        if let Some(path) = self.token_path() {
            let _ = std::fs::remove_file(path);
        }
    }

    fn clear_auth(&mut self) {
        self.token = None;
        self.current_user = None;
        self.me_stats = None;
        self.clear_token_file();
    }

    fn is_manager(&self) -> bool {
        matches!(
            self.current_user.as_ref().map(|u| u.role.as_str()),
            Some("admin") | Some("moderator")
        )
    }

    fn current_tab(&self) -> NavTab {
        match self.screen {
            Screen::MyPosts => NavTab::MyPosts,
            Screen::ShareForm => NavTab::Share,
            Screen::Account | Screen::Login => NavTab::Account,
            Screen::Admin => NavTab::Admin,
            _ => NavTab::Home,
        }
    }

    fn fetch_posts(&mut self, ctx: &egui::Context) {
        if self.posts_loading {
            return;
        }
        self.posts_loading = true;
        self.posts_error = None;
        let token = self.token.clone();
        let q = self.search.trim().to_string();
        let url = if q.is_empty() {
            format!("{API_BASE}/api/posts?limit=100")
        } else {
            format!("{API_BASE}/api/posts?limit=100&q={}", percent_encode(&q))
        };
        self.posts_rx = Some(spawn_req(ctx, move || {
            http_json::<Vec<ApiPost>>("GET", &url, token.as_deref(), None)
        }));
    }

    fn open_detail(&mut self, slug: String, ctx: &egui::Context) {
        self.screen = Screen::Detail;
        self.detail = None;
        self.detail_error = None;
        self.detail_loading = true;
        self.selected_file = 0;
        self.show_likers = false;
        self.reply_to = None;
        self.reply_draft.clear();
        self.top_comment_draft.clear();
        self.comment_error = None;
        self.confirm_delete_comment = None;
        self.detail_slug = Some(slug.clone());
        let token = self.token.clone();
        self.detail_rx = Some(spawn_req(ctx, move || {
            http_json::<ApiDetail>(
                "GET",
                &format!("{API_BASE}/api/posts/{slug}"),
                token.as_deref(),
                None,
            )
        }));
    }

    fn refetch_detail(&mut self, ctx: &egui::Context) {
        if let Some(slug) = self.detail_slug.clone() {
            self.open_detail(slug, ctx);
        }
    }

    fn toggle_like(&mut self, ctx: &egui::Context) {
        let Some(detail) = &self.detail else { return };
        let post_id = detail.id.clone();
        if self.like_rx.is_some() {
            return;
        }
        self.like_backup = Some((detail.liked, detail.like_count));
        if let Some(d) = &mut self.detail {
            d.liked = !d.liked;
            d.like_count = if d.liked { d.like_count + 1 } else { (d.like_count - 1).max(0) };
        }
        let token = self.token.clone();
        self.like_rx = Some(spawn_req(ctx, move || {
            http_json::<LikeResponse>(
                "POST",
                &format!("{API_BASE}/api/mobile/posts/{post_id}/like"),
                token.as_deref(),
                Some(serde_json::json!({})),
            )
        }));
    }

    fn comment_submit(&mut self, ctx: &egui::Context, parent_id: Option<String>, content: String) {
        let Some(detail) = &self.detail else { return };
        if self.comment_loading {
            return;
        }
        let post_id = detail.id.clone();
        self.comment_loading = true;
        self.comment_error = None;
        let token = self.token.clone();
        self.comment_rx = Some(spawn_req(ctx, move || {
            http_json::<Value>(
                "POST",
                &format!("{API_BASE}/api/mobile/posts/{post_id}/comments"),
                token.as_deref(),
                Some(serde_json::json!({ "content": content, "parentId": parent_id })),
            )
        }));
    }

    fn comment_delete(&mut self, ctx: &egui::Context, comment_id: String) {
        if self.delete_comment_rx.is_some() {
            return;
        }
        let token = self.token.clone();
        self.delete_comment_rx = Some(spawn_req(ctx, move || {
            http_json::<Value>(
                "DELETE",
                &format!("{API_BASE}/api/mobile/comments/{comment_id}"),
                token.as_deref(),
                None,
            )
        }));
    }

    fn poll_channels(&mut self, ctx: &egui::Context) {
        if let Some(rx) = &self.posts_rx {
            match rx.try_recv() {
                Ok(Ok(posts)) => {
                    self.posts = Some(posts);
                    self.posts_loading = false;
                    self.posts_rx = None;
                }
                Ok(Err(e)) => {
                    self.posts_error = Some(e);
                    self.posts_loading = false;
                    self.posts_rx = None;
                }
                Err(_) => {}
            }
        }
        if let Some(rx) = &self.detail_rx {
            match rx.try_recv() {
                Ok(Ok(detail)) => {
                    self.detail = Some(detail);
                    self.detail_loading = false;
                    self.detail_rx = None;
                    self.selected_file = 0;
                }
                Ok(Err(e)) => {
                    self.detail_error = Some(e);
                    self.detail_loading = false;
                    self.detail_rx = None;
                }
                Err(_) => {}
            }
        }
        if let Some(rx) = &self.me_rx {
            match rx.try_recv() {
                Ok(Ok(resp)) => {
                    self.current_user = Some(resp.user);
                    self.me_stats = Some(resp.stats);
                    self.me_loading = false;
                    self.me_rx = None;
                }
                Ok(Err(e)) => {
                    self.me_error = Some(e);
                    self.me_loading = false;
                    self.me_rx = None;
                }
                Err(_) => {}
            }
        }
        if let Some(rx) = &self.login_rx {
            match rx.try_recv() {
                Ok(Ok(resp)) => {
                    self.token = Some(resp.token);
                    self.current_user = Some(resp.user);
                    self.save_token_file();
                    self.login_loading = false;
                    self.login_rx = None;
                    self.login_code_input.clear();
                    self.login_error = None;
                    self.screen = Screen::Account;
                    self.fetch_me(ctx);
                }
                Ok(Err(e)) => {
                    self.login_error = Some(e);
                    self.login_loading = false;
                    self.login_rx = None;
                }
                Err(_) => {}
            }
        }
        if let Some(rx) = &self.like_rx {
            match rx.try_recv() {
                Ok(Ok(resp)) => {
                    if let Some(d) = &mut self.detail {
                        d.liked = resp.liked;
                        d.like_count = resp.like_count;
                    }
                    self.like_backup = None;
                    self.like_rx = None;
                }
                Ok(Err(_)) => {
                    if let Some((liked, count)) = self.like_backup.take() {
                        if let Some(d) = &mut self.detail {
                            d.liked = liked;
                            d.like_count = count;
                        }
                    }
                    self.like_rx = None;
                }
                Err(_) => {}
            }
        }
        if let Some(rx) = &self.comment_rx {
            match rx.try_recv() {
                Ok(Ok(_)) => {
                    self.comment_loading = false;
                    self.comment_rx = None;
                    self.refetch_detail(ctx);
                }
                Ok(Err(e)) => {
                    self.comment_error = Some(e);
                    self.comment_loading = false;
                    self.comment_rx = None;
                }
                Err(_) => {}
            }
        }
        if let Some(rx) = &self.delete_comment_rx {
            match rx.try_recv() {
                Ok(Ok(_)) => {
                    self.delete_comment_rx = None;
                    self.confirm_delete_comment = None;
                    self.refetch_detail(ctx);
                }
                Ok(Err(e)) => {
                    self.comment_error = Some(e);
                    self.delete_comment_rx = None;
                }
                Err(_) => {}
            }
        }
        if let Some(rx) = &self.my_posts_rx {
            match rx.try_recv() {
                Ok(Ok(posts)) => {
                    self.my_posts = Some(posts);
                    self.my_posts_loading = false;
                    self.my_posts_rx = None;
                }
                Ok(Err(e)) => {
                    self.my_posts_error = Some(e);
                    self.my_posts_loading = false;
                    self.my_posts_rx = None;
                }
                Err(_) => {}
            }
        }
        if let Some(rx) = &self.delete_post_rx {
            match rx.try_recv() {
                Ok(Ok(_)) => {
                    self.delete_post_rx = None;
                    self.confirm_delete_post = None;
                    self.my_posts = None;
                }
                Ok(Err(e)) => {
                    self.my_posts_error = Some(e);
                    self.delete_post_rx = None;
                }
                Err(_) => {}
            }
        }
        if let Some(rx) = &self.edit_detail_rx {
            match rx.try_recv() {
                Ok(Ok(detail)) => {
                    self.edit_detail_rx = None;
                    self.populate_form_from_detail(&detail);
                    self.screen = Screen::ShareForm;
                }
                Ok(Err(e)) => {
                    self.edit_detail_rx = None;
                    self.my_posts_error = Some(e);
                }
                Err(_) => {}
            }
        }
        if let Some(rx) = &self.share_rx {
            match rx.try_recv() {
                Ok(Ok(resp)) => {
                    self.share_loading = false;
                    self.share_rx = None;
                    self.share_error = None;
                    self.my_posts = None;
                    self.open_detail(resp.slug, ctx);
                }
                Ok(Err(e)) => {
                    self.share_error = Some(e);
                    self.share_loading = false;
                    self.share_rx = None;
                }
                Err(_) => {}
            }
        }
        if let Some(rx) = &self.profile_rx {
            match rx.try_recv() {
                Ok(Ok(profile)) => {
                    self.profile = Some(profile);
                    self.profile_loading = false;
                    self.profile_rx = None;
                }
                Ok(Err(e)) => {
                    self.profile_error = Some(e);
                    self.profile_loading = false;
                    self.profile_rx = None;
                }
                Err(_) => {}
            }
        }
        if let Some(rx) = &self.admin_users_rx {
            match rx.try_recv() {
                Ok(Ok(users)) => {
                    self.admin_users = Some(users);
                    self.admin_users_loading = false;
                    self.admin_users_rx = None;
                }
                Ok(Err(e)) => {
                    self.admin_error = Some(e);
                    self.admin_users_loading = false;
                    self.admin_users_rx = None;
                }
                Err(_) => {}
            }
        }
        if let Some(rx) = &self.admin_posts_rx {
            match rx.try_recv() {
                Ok(Ok(posts)) => {
                    self.admin_posts = Some(posts);
                    self.admin_posts_loading = false;
                    self.admin_posts_rx = None;
                }
                Ok(Err(e)) => {
                    self.admin_error = Some(e);
                    self.admin_posts_loading = false;
                    self.admin_posts_rx = None;
                }
                Err(_) => {}
            }
        }
        if let Some(rx) = &self.admin_action_rx {
            match rx.try_recv() {
                Ok(Ok(_)) => {
                    self.admin_action_rx = None;
                    self.admin_users = None;
                    self.admin_posts = None;
                    self.confirm_delete_admin_post = None;
                }
                Ok(Err(e)) => {
                    self.admin_error = Some(e);
                    self.admin_action_rx = None;
                }
                Err(_) => {}
            }
        }
        if let Some(rx) = &self.logout_rx {
            match rx.try_recv() {
                Ok(_) => {
                    self.logout_rx = None;
                    self.clear_auth();
                    self.screen = Screen::Home;
                }
                Err(_) => {}
            }
        }
        if let Some(rx) = &self.delete_account_rx {
            match rx.try_recv() {
                Ok(_) => {
                    self.delete_account_rx = None;
                    self.clear_auth();
                    self.confirm_delete_account = false;
                    self.screen = Screen::Home;
                }
                Err(_) => {}
            }
        }
        if (self.posts_loading || self.detail_loading || self.me_loading || self.login_loading)
            && self.last_repaint.elapsed() > Duration::from_millis(300)
        {
            self.last_repaint = Instant::now();
        }
    }

    fn home_ui(&mut self, ui: &mut egui::Ui) {
        let ctx = ui.ctx().clone();
        let mut refresh_posts = false;
        let mut type_clicked: Option<usize> = None;
        let mut sort_clicked: Option<usize> = None;
        egui::Panel::top("app_bar").show(ui, |ui| {
            ui.horizontal(|ui| {
                logo_image(ui, &self.logo, 36.0);
                ui.vertical(|ui| {
                    ui.horizontal(|ui| {
                        ui.spacing_mut().item_spacing.x = 0.0;
                        ui.label(mtext("Light", 18.0, ON_SURFACE));
                        ui.label(mtext("code", 18.0, PRIMARY));
                    });
                    let slogan_color = Color32::from_rgba_unmultiplied(
                        ON_SURFACE_VARIANT.r(),
                        ON_SURFACE_VARIANT.g(),
                        ON_SURFACE_VARIANT.b(),
                        153,
                    );
                    ui.label(
                        RichText::new("Kodunun tek değer gördüğü yer Lightcode A.Ş.")
                            .size(9.0)
                            .color(slogan_color),
                    );
                });
                ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                    if ui
                        .button(RichText::new("Yenile").color(PRIMARY))
                        .clicked()
                    {
                        refresh_posts = true;
                    }
                });
            });
            ui.add_space(10.0);
            // Hap arama cubugu (sitedeki gibi)
            let mut do_search = false;
            egui::Frame::new()
                .fill(SURFACE_CONTAINER_HIGH)
                .stroke(Stroke::new(1.0, OUTLINE_VARIANT_50))
                .corner_radius(CornerRadius::same(255))
                .inner_margin(Margin {
                    left: 16,
                    right: 6,
                    top: 5,
                    bottom: 5,
                })
                .show(ui, |ui| {
                    ui.horizontal(|ui| {
                        let rect = ui
                            .allocate_response(Vec2::splat(20.0), egui::Sense::hover())
                            .rect;
                        let c = rect.center();
                        ui.painter().circle_stroke(
                            c,
                            5.0,
                            Stroke::new(2.0, ON_SURFACE_VARIANT),
                        );
                        seg(
                            ui,
                            Pos2::new(c.x + 3.5, c.y + 3.5),
                            Pos2::new(c.x + 8.0, c.y + 8.0),
                            ON_SURFACE_VARIANT,
                        );
                        let avail = ui.available_width();
                        let resp = ui.add(
                            egui::TextEdit::singleline(&mut self.search)
                                .hint_text("Kod ara...")
                                .frame(egui::Frame::new())
                                .desired_width((avail * 0.62).max(80.0)),
                        );
                        if resp.lost_focus()
                            && ui.input(|i| i.key_pressed(egui::Key::Enter))
                        {
                            do_search = true;
                        }
                        if ui
                            .add(
                                egui::Button::new(mtext("Ara", 14.0, ON_PRIMARY))
                                    .fill(PRIMARY)
                                    .corner_radius(CornerRadius::same(255)),
                            )
                            .clicked()
                        {
                            do_search = true;
                        }
                    });
                });
            if do_search {
                refresh_posts = true;
            }
            ui.add_space(10.0);
            ui.horizontal_wrapped(|ui| {
                let labels = ["Tümü", "BDScript", "BDScript 2", "BDScript Unstable"];
                for (i, label) in labels.iter().enumerate() {
                    if pill_chip(
                        ui,
                        label,
                        self.home_type_idx == i,
                        PRIMARY,
                        ON_PRIMARY,
                    )
                    .clicked()
                    {
                        type_clicked = Some(i);
                    }
                }
            });
            ui.add_space(8.0);
            ui.horizontal_wrapped(|ui| {
                let labels = ["En Yeni", "Çok Görüntülenen", "Çok Beğenilen"];
                for (i, label) in labels.iter().enumerate() {
                    if pill_chip(
                        ui,
                        label,
                        self.home_sort_idx == i,
                        SURFACE_CONTAINER_HIGHEST,
                        ON_SURFACE,
                    )
                    .clicked()
                    {
                        sort_clicked = Some(i);
                    }
                }
            });
            ui.separator();
        });
        if refresh_posts {
            self.fetch_posts(&ctx);
        }
        if let Some(i) = type_clicked {
            self.home_type_idx = i;
        }
        if let Some(i) = sort_clicked {
            self.home_sort_idx = i;
        }

        let mut clicked_slug: Option<String> = None;
        let mut retry_posts = false;
        let mut go_share_empty = false;
        egui::CentralPanel::default().show(ui, |ui| {
            egui::ScrollArea::vertical()
                .auto_shrink([false, false])
                .show(ui, |ui| {
                    if self.posts_loading && self.posts.is_none() {
                        ui.vertical_centered(|ui| {
                            ui.spinner();
                            ui.label(
                                RichText::new("Kodlar yükleniyor...")
                                    .color(ON_SURFACE_VARIANT),
                            );
                        });
                        return;
                    }
                    if let Some(error) = &self.posts_error {
                        egui::Frame::new()
                            .fill(ERROR_CONTAINER)
                            .corner_radius(CornerRadius::same(24))
                            .inner_margin(Margin::same(16))
                            .show(ui, |ui| {
                                ui.label(
                                    RichText::new(error.clone())
                                        .color(ON_ERROR_CONTAINER),
                                );
                                if ui
                                    .button(RichText::new("Tekrar dene").strong())
                                    .clicked()
                                {
                                    retry_posts = true;
                                }
                            });
                        return;
                    }

                    let query = self.search.trim().to_lowercase();
                    let type_idx = self.home_type_idx;
                    let sort_idx = self.home_sort_idx;
                    let mut filtered: Vec<&ApiPost> = match &self.posts {
                        Some(posts) => posts
                            .iter()
                            .filter(|p| {
                                let type_ok = match type_idx {
                                    1 => p.script_type == "bdscript",
                                    2 => p.script_type == "bdscript2",
                                    3 => p.script_type == "bdscript-unstable",
                                    _ => true,
                                };
                                type_ok
                                    && (query.is_empty()
                                        || p.title.to_lowercase().contains(&query)
                                        || p.author.username.to_lowercase().contains(&query)
                                        || script_label(&p.script_type)
                                            .to_lowercase()
                                            .contains(&query))
                            })
                            .collect(),
                        None => Vec::new(),
                    };
                    match sort_idx {
                        1 => filtered.sort_by(|a, b| b.views.cmp(&a.views)),
                        2 => filtered.sort_by(|a, b| b.like_count.cmp(&a.like_count)),
                        _ => {}
                    }

                    if filtered.is_empty() {
                        let truly_empty = query.is_empty()
                            && self
                                .posts
                                .as_ref()
                                .map(|p| p.is_empty())
                                .unwrap_or(false);
                        ui.vertical_centered(|ui| {
                            ui.add_space(48.0);
                            if truly_empty {
                                ui.label(btext("Henüz kod yok", 20.0, ON_SURFACE));
                                ui.add_space(12.0);
                                if ui
                                    .add(
                                        egui::Button::new(mtext(
                                            "Kod Paylaş",
                                            15.0,
                                            ON_PRIMARY,
                                        ))
                                        .fill(PRIMARY)
                                        .corner_radius(CornerRadius::same(255)),
                                    )
                                    .clicked()
                                {
                                    go_share_empty = true;
                                }
                            } else {
                                let rect = ui
                                    .allocate_response(Vec2::splat(56.0), egui::Sense::hover())
                                    .rect;
                                draw_heart(ui, rect.center(), 56.0, ON_SURFACE_VARIANT);
                                ui.label(btext("Kod bulunamadı", 18.0, ON_SURFACE));
                                ui.label(
                                    RichText::new("Arama sonucuna uygun kod yok.")
                                        .color(ON_SURFACE_VARIANT),
                                );
                            }
                        });
                        return;
                    }

                    for post in filtered {
                        let resp = card_frame().show(ui, |ui| {
                            ui.horizontal(|ui| {
                                avatar(ui, &post.author, 40.0);
                                ui.vertical(|ui| {
                                    ui.label(
                                        RichText::new(&post.title)
                                            .size(16.0)
                                            .strong()
                                            .color(ON_SURFACE),
                                    );
                                    ui.label(
                                        RichText::new(format!(
                                            "@{} · {}",
                                            post.author.username,
                                            script_label(&post.script_type)
                                        ))
                                        .size(13.0)
                                        .color(ON_SURFACE_VARIANT),
                                    );
                                });
                            });
                            ui.add_space(6.0);
                            ui.horizontal(|ui| {
                                let rect = ui
                                    .allocate_response(
                                        Vec2::new(18.0, 18.0),
                                        egui::Sense::hover(),
                                    )
                                    .rect;
                                draw_heart(
                                    ui,
                                    rect.center(),
                                    16.0,
                                    if post.liked { PRIMARY } else { ON_SURFACE_VARIANT },
                                );
                                ui.label(
                                    RichText::new(post.like_count.to_string())
                                        .size(13.0)
                                        .color(ON_SURFACE_VARIANT),
                                );
                                ui.label(
                                    RichText::new(format!(
                                        "{} görüntülenme · {} dosya",
                                        post.views, post.file_count
                                    ))
                                    .size(13.0)
                                    .color(ON_SURFACE_VARIANT),
                                );
                            });
                        });
                        if resp.response.clicked() {
                            clicked_slug = Some(post.slug.clone());
                        }
                        ui.add_space(10.0);
                    }
                });
        });

        if retry_posts {
            self.fetch_posts(&ctx);
        }
        if go_share_empty {
            self.navigate(NavTab::Share, &ctx);
        }
        if let Some(slug) = clicked_slug {
            self.open_detail(slug, &ctx);
        }
    }

    fn detail_ui(&mut self, ui: &mut egui::Ui) {
        let ctx = ui.ctx().clone();
        let mut go_back = false;
        egui::Panel::top("detail_bar").show(ui, |ui| {
            ui.horizontal(|ui| {
                if ui.button(RichText::new("Geri").color(PRIMARY)).clicked() {
                    go_back = true;
                }
                ui.label(
                    RichText::new("Lightcode")
                        .size(16.0)
                        .strong()
                        .color(ON_SURFACE),
                );
                ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                    ui.label(
                        RichText::new(APP_VERSION)
                            .size(12.0)
                            .color(ON_SURFACE_VARIANT),
                    );
                });
            });
        });

        let like_snapshot = self
            .detail
            .as_ref()
            .map(|d| (d.id.clone(), d.liked, d.like_count));
        let mut selected = self.selected_file;
        let mut copy_content: Option<String> = None;
        let mut toggle_like = false;
        let mut go_login = false;
        let mut open_profile: Option<String> = None;
        let mut submit_top_comment = false;
        let mut submit_reply: Option<(String, String)> = None;
        let mut delete_comment_id: Option<String> = None;
        let mut open_reply_for: Option<String> = None;

        egui::CentralPanel::default().show(ui, |ui| {
            egui::ScrollArea::vertical()
                .auto_shrink([false, false])
                .show(ui, |ui| {
                    if self.detail_loading && self.detail.is_none() {
                        ui.vertical_centered(|ui| {
                            ui.spinner();
                            ui.label(
                                RichText::new("Kod yükleniyor...")
                                    .color(ON_SURFACE_VARIANT),
                            );
                        });
                        return;
                    }
                    if let Some(error) = &self.detail_error {
                        egui::Frame::new()
                            .fill(ERROR_CONTAINER)
                            .corner_radius(CornerRadius::same(24))
                            .inner_margin(Margin::same(16))
                            .show(ui, |ui| {
                                ui.label(
                                    RichText::new(error.clone())
                                        .color(ON_ERROR_CONTAINER),
                                );
                                if ui.button(RichText::new("Anasayfa").strong()).clicked() {
                                    go_back = true;
                                }
                            });
                        return;
                    }
                    let Some(detail) = &self.detail else {
                        return;
                    };
                    ui.label(btext(&detail.title, 24.0, ON_SURFACE));
                    ui.add_space(4.0);
                    ui.horizontal(|ui| {
                        avatar(ui, &detail.author, 36.0);
                        ui.vertical(|ui| {
                            ui.label(
                                RichText::new(display_name(&detail.author))
                                    .strong()
                                    .color(ON_SURFACE),
                            );
                            ui.label(
                                RichText::new(format!("@{}", detail.author.username))
                                    .size(13.0)
                                    .color(ON_SURFACE_VARIANT),
                            );
                        });
                        if ui
                            .button(RichText::new("Profil").color(PRIMARY))
                            .clicked()
                        {
                            open_profile = Some(detail.author.username.clone());
                        }
                    });
                    ui.add_space(6.0);
                    ui.horizontal(|ui| {
                        egui::Frame::new()
                            .fill(PRIMARY_CONTAINER)
                            .corner_radius(CornerRadius::same(255))
                            .inner_margin(Margin::same(6))
                            .show(ui, |ui| {
                                ui.label(
                                    RichText::new(script_label(&detail.script_type))
                                        .size(12.0)
                                        .strong()
                                        .color(ON_PRIMARY_CONTAINER),
                                );
                            });
                        let date_part = detail.created_at.split('T').next().unwrap_or("");
                        ui.label(
                            RichText::new(format!("{} görüntülenme · {}", detail.views, date_part))
                                .size(13.0)
                                .color(ON_SURFACE_VARIANT),
                        );

                        let logged_in = self.token.is_some();
                        if logged_in {
                            let liked_now = like_snapshot.map(|s| s.1).unwrap_or(detail.liked);
                            let count_now = detail.like_count;
                            let fill = if liked_now { PRIMARY } else { SURFACE_CONTAINER_HIGH };
                            let fg = if liked_now { ON_PRIMARY } else { ON_SURFACE };
                            let resp = ui.allocate_response(
                                Vec2::new(104.0, 40.0),
                                egui::Sense::click(),
                            );
                            let rect = resp.rect;
                            ui.painter().rect_filled(
                                rect,
                                CornerRadius::same(20),
                                fill,
                            );
                            draw_heart(
                                ui,
                                Pos2::new(rect.left() + 24.0, rect.center().y),
                                18.0,
                                fg,
                            );
                            ui.painter().text(
                                Pos2::new(rect.center().x + 8.0, rect.center().y),
                                ALIGN_CENTER_CENTER,
                                count_now.to_string(),
                                egui::FontId::proportional(15.0),
                                fg,
                            );
                            // Basılı tutma: kalp atanlar popup'ı
                            if resp.is_pointer_button_down_on() {
                                if self.like_pressed_since.is_none() {
                                    self.like_pressed_since = Some(Instant::now());
                                }
                                if let Some(t) = self.like_pressed_since {
                                    if t.elapsed() >= Duration::from_millis(500) && !self.show_likers {
                                        self.show_likers = true;
                                        self.suppress_like_click = true;
                                    }
                                }
                            } else {
                                self.like_pressed_since = None;
                            }
                            if resp.clicked() {
                                if self.suppress_like_click {
                                    self.suppress_like_click = false;
                                } else {
                                    toggle_like = true;
                                }
                            }
                            let _ = liked_now;
                        } else if ui
                            .button(RichText::new("Beğenmek için giriş yap").color(PRIMARY))
                            .clicked()
                        {
                            go_login = true;
                        }
                    });

                    if !detail.description.trim().is_empty() {
                        ui.add_space(10.0);
                        card_frame().show(ui, |ui| {
                            ui.label(
                                RichText::new("Açıklama")
                                    .size(12.0)
                                    .strong()
                                    .color(ON_SURFACE_VARIANT),
                            );
                            ui.label(
                                RichText::new(&detail.description).color(ON_SURFACE),
                            );
                        });
                    }

                    ui.add_space(12.0);
                    ui.label(btext("Dosyalar", 18.0, ON_SURFACE));
                    ui.horizontal_wrapped(|ui| {
                        for (i, file) in detail.files.iter().enumerate() {
                            if pill_chip(
                                ui,
                                &file.filename,
                                i == selected,
                                PRIMARY,
                                ON_PRIMARY,
                            )
                            .clicked()
                            {
                                selected = i;
                            }
                        }
                    });
                    if let Some(file) = detail.files.get(selected) {
                        ui.horizontal(|ui| {
                            ui.label(
                                RichText::new(&file.filename)
                                    .monospace()
                                    .strong()
                                    .color(ON_SURFACE),
                            );
                            if ui
                                .button(RichText::new("Kopyala").color(PRIMARY))
                                .clicked()
                            {
                                copy_content = Some(file.content.clone());
                            }
                        });
                        let mut content = file.content.clone();
                        ui.add(
                            egui::TextEdit::multiline(&mut content)
                                .interactive(false)
                                .frame(
                                    egui::Frame::new()
                                        .fill(SURFACE_CONTAINER_LOWEST)
                                        .stroke(Stroke::new(
                                            1.0,
                                            OUTLINE_VARIANT_50,
                                        ))
                                        .corner_radius(CornerRadius::same(16))
                                        .inner_margin(Margin::same(12)),
                                )
                                .font(egui::TextStyle::Monospace)
                                .desired_width(f32::INFINITY)
                                .desired_rows(12),
                        );
                    }

                    if !detail.variables.is_empty() {
                        ui.add_space(10.0);
                        card_frame().show(ui, |ui| {
                            ui.label(btext("Değişkenler", 16.0, PRIMARY));
                            for entry in &detail.variables {
                                ui.horizontal(|ui| {
                                    egui::Frame::new()
                                        .fill(PRIMARY_CONTAINER)
                                        .corner_radius(CornerRadius::same(8))
                                        .inner_margin(Margin::same(4))
                                        .show(ui, |ui| {
                                            ui.label(
                                                RichText::new(&entry.variable)
                                                    .monospace()
                                                    .size(13.0)
                                                    .color(ON_PRIMARY_CONTAINER),
                                            );
                                        });
                                    if entry.value.is_empty() {
                                        ui.label(
                                            RichText::new("Değer belirtilmemiş")
                                                .size(13.0)
                                                .color(ON_SURFACE_VARIANT),
                                        );
                                    } else {
                                        ui.label(
                                            RichText::new(&entry.value)
                                                .monospace()
                                                .size(13.0)
                                                .color(ON_SURFACE),
                                        );
                                    }
                                });
                            }
                        });
                    }

                    // Yorumlar
                    ui.add_space(14.0);
                    ui.horizontal(|ui| {
                        ui.label(btext("Yorumlar", 18.0, ON_SURFACE));
                        ui.label(
                            RichText::new(detail.comment_count.to_string())
                                .size(13.0)
                                .color(ON_SURFACE_VARIANT),
                        );
                    });
                    if let Some(err) = &self.comment_error {
                        egui::Frame::new()
                            .fill(ERROR_CONTAINER)
                            .corner_radius(CornerRadius::same(16))
                            .inner_margin(Margin::same(10))
                            .show(ui, |ui| {
                                ui.label(
                                    RichText::new(err.clone())
                                        .color(ON_ERROR_CONTAINER),
                                );
                            });
                        ui.add_space(8.0);
                    }
                    if self.current_user.is_some() && !detail.current_user_has_commented {
                        ui.add(
                            egui::TextEdit::multiline(&mut self.top_comment_draft)
                                .hint_text("Yorum yaz...")
                                .desired_width(f32::INFINITY)
                                .desired_rows(3),
                        );
                        ui.horizontal(|ui| {
                            ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                                if ui
                                    .button(
                                        RichText::new("Yorum Yap")
                                            .strong()
                                            .color(ON_PRIMARY),
                                    )
                                    .clicked()
                                {
                                    submit_top_comment = true;
                                }
                            });
                        });
                    } else if self.current_user.is_some() {
                        card_frame().show(ui, |ui| {
                            ui.label(
                                RichText::new("Bu kodda yorum hakkını kullandın")
                                    .strong()
                                    .color(ON_SURFACE),
                            );
                            ui.label(
                                RichText::new("Her kodda bir yorum hakkın var. Yorumunu silersen yeniden yazabilirsin.")
                                    .size(13.0)
                                    .color(ON_SURFACE_VARIANT),
                            );
                        });
                    } else {
                        card_frame().show(ui, |ui| {
                            ui.label(
                                RichText::new("Yorum yapmak için giriş yap")
                                    .strong()
                                    .color(ON_SURFACE),
                            );
                            if ui
                                .button(RichText::new("Giriş Yap").color(PRIMARY))
                                .clicked()
                            {
                                go_login = true;
                            }
                        });
                    }

                    if detail.comments.is_empty() {
                        ui.add_space(6.0);
                        ui.label(
                            RichText::new("Henüz yorum yok.")
                                .color(ON_SURFACE_VARIANT),
                        );
                    }
                    for thread in &detail.comments {
                        ui.add_space(10.0);
                        card_frame().show(ui, |ui| {
                            ui.horizontal(|ui| {
                                avatar(ui, &thread.author, 36.0);
                                ui.vertical(|ui| {
                                    ui.label(
                                        RichText::new(display_name(&thread.author))
                                            .strong()
                                            .color(ON_SURFACE),
                                    );
                                    ui.label(
                                        RichText::new(format!("@{}", thread.author.username))
                                            .size(13.0)
                                            .color(ON_SURFACE_VARIANT),
                                    );
                                });
                                let date_part = thread.created_at.split('T').next().unwrap_or("");
                                ui.label(
                                    RichText::new(date_part)
                                        .size(12.0)
                                        .color(ON_SURFACE_VARIANT),
                                );
                            });
                            ui.label(RichText::new(&thread.content).color(ON_SURFACE));
                            ui.horizontal(|ui| {
                                if self.current_user.is_some() && !thread.current_user_replied {
                                    if ui
                                        .button(RichText::new("Yanıtla").color(PRIMARY))
                                        .clicked()
                                        {
                                            open_reply_for = Some(thread.id.clone());
                                        }
                                }
                                if thread.current_user_replied {
                                    ui.label(
                                        RichText::new("Yanıt verdin")
                                            .size(13.0)
                                            .color(PRIMARY),
                                    );
                                }
                                if thread.can_delete {
                                    if ui
                                        .button(RichText::new("Sil").color(ERROR_LIGHT))
                                        .clicked()
                                    {
                                        self.confirm_delete_comment = Some(thread.id.clone());
                                    }
                                }
                            });
                            if self.confirm_delete_comment.as_deref() == Some(thread.id.as_str()) {
                                ui.horizontal(|ui| {
                                    ui.label(
                                        RichText::new("Bu yorum ve yanıtları silinsin mi?")
                                            .size(13.0)
                                            .color(ON_ERROR_CONTAINER),
                                    );
                                    if ui.button(RichText::new("Vazgeç").color(PRIMARY)).clicked() {
                                        self.confirm_delete_comment = None;
                                    }
                                    if ui.button(RichText::new("Sil").color(ERROR_LIGHT)).clicked() {
                                        delete_comment_id = Some(thread.id.clone());
                                    }
                                });
                            }
                            if self.reply_to.as_deref() == Some(thread.id.as_str()) {
                                ui.add(
                                    egui::TextEdit::multiline(&mut self.reply_draft)
                                        .hint_text(format!(
                                            "@{} kullanıcısına yanıt yaz...",
                                            thread.author.username
                                        ))
                                        .desired_width(f32::INFINITY)
                                        .desired_rows(2),
                                );
                                ui.horizontal(|ui| {
                                    if ui.button(RichText::new("Vazgeç").color(PRIMARY)).clicked() {
                                        self.reply_to = None;
                                        self.reply_draft.clear();
                                    }
                                    if ui
                                        .button(RichText::new("Yanıtla").strong().color(ON_PRIMARY))
                                        .clicked()
                                    {
                                        submit_reply = Some((
                                            thread.id.clone(),
                                            self.reply_draft.clone(),
                                        ));
                                    }
                                });
                            }
                            for reply in &thread.replies {
                                ui.add_space(6.0);
                                ui.horizontal(|ui| {
                                    avatar(ui, &reply.author, 28.0);
                                    ui.vertical(|ui| {
                                        ui.label(
                                            RichText::new(format!(
                                                "{}  @{}",
                                                display_name(&reply.author),
                                                reply.author.username
                                            ))
                                            .strong()
                                            .color(ON_SURFACE),
                                        );
                                        ui.label(
                                            RichText::new(&reply.content).color(ON_SURFACE),
                                        );
                                    });
                                });
                                if reply.can_delete {
                                    if ui
                                        .button(RichText::new("Sil").color(ERROR_LIGHT))
                                        .clicked()
                                    {
                                        delete_comment_id = Some(reply.id.clone());
                                    }
                                }
                            }
                        });
                    }
                });
            self.selected_file = selected;
            if let Some(text) = copy_content {
                ui.ctx().copy_text(text);
            }
        });

        if go_back {
            self.screen = Screen::Home;
        }
        if go_login {
            self.screen = Screen::Login;
        }
        if let Some(username) = open_profile {
            self.open_profile(username, &ctx);
        }
        if let Some(thread_id) = open_reply_for {
            self.reply_to = Some(thread_id);
            self.reply_draft.clear();
        }
        if submit_top_comment {
            let content = self.top_comment_draft.trim().to_string();
            if !content.is_empty() {
                self.top_comment_draft.clear();
                self.comment_submit(&ctx, None, content);
            }
        }
        if let Some((parent_id, content)) = submit_reply {
            let content = content.trim().to_string();
            if !content.is_empty() {
                self.reply_to = None;
                self.reply_draft.clear();
                self.comment_submit(&ctx, Some(parent_id), content);
            }
        }
        if let Some(comment_id) = delete_comment_id {
            self.confirm_delete_comment = None;
            self.comment_delete(&ctx, comment_id);
        }
        if toggle_like {
            self.toggle_like(&ctx);
        }
        let _ = like_snapshot;

        if self.show_likers {
            let mut open = true;
            let likers: Vec<ApiAuthor> = self
                .detail
                .as_ref()
                .map(|d| d.likers.clone())
                .unwrap_or_default();
            let like_count = self.detail.as_ref().map(|d| d.like_count).unwrap_or(0);
            egui::Window::new("Kalp Atanlar")
                .open(&mut open)
                .anchor(Align2::CENTER_CENTER, Vec2::ZERO)
                .collapsible(false)
                .resizable(false)
                .frame(
                    egui::Frame::new()
                        .fill(SURFACE_CONTAINER_HIGH)
                        .corner_radius(CornerRadius::same(28))
                        .inner_margin(Margin::same(20)),
                )
                .show(ui.ctx(), |ui| {
                    ui.horizontal(|ui| {
                        let rect = ui
                            .allocate_response(Vec2::splat(36.0), egui::Sense::hover())
                            .rect;
                        draw_heart(ui, rect.center(), 24.0, PRIMARY);
                        ui.vertical(|ui| {
                            ui.label(btext("Kalp Atanlar", 18.0, ON_SURFACE));
                            ui.label(
                                RichText::new(format!("{like_count} beğeni"))
                                    .size(13.0)
                                    .color(ON_SURFACE_VARIANT),
                            );
                        });
                    });
                    ui.add_space(10.0);
                    if likers.is_empty() {
                        ui.label(
                            RichText::new("Henüz kalp atan yok.")
                                .color(ON_SURFACE_VARIANT),
                        );
                    } else {
                        egui::ScrollArea::vertical()
                            .max_height(320.0)
                            .show(ui, |ui| {
                                for liker in &likers {
                                    ui.horizontal(|ui| {
                                        avatar(ui, liker, 36.0);
                                        ui.vertical(|ui| {
                                            ui.label(
                                                RichText::new(display_name(liker))
                                                    .strong()
                                                    .color(ON_SURFACE),
                                            );
                                            ui.label(
                                                RichText::new(format!("@{}", liker.username))
                                                    .size(13.0)
                                                    .color(ON_SURFACE_VARIANT),
                                            );
                                        });
                                        let rect = ui
                                            .allocate_response(
                                                Vec2::new(18.0, 18.0),
                                                egui::Sense::hover(),
                                            )
                                            .rect;
                                        draw_heart(ui, rect.center(), 16.0, PRIMARY);
                                    });
                                    ui.add_space(6.0);
                                }
                            });
                    }
                    ui.add_space(10.0);
                    ui.horizontal(|ui| {
                        ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                            if ui
                                .button(RichText::new("Tamam").strong().color(ON_PRIMARY))
                                .clicked()
                            {
                                self.show_likers = false;
                            }
                        });
                    });
                });
            if !open {
                self.show_likers = false;
            }
        }
    }
}

impl eframe::App for LightcodeApp {
    fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
        self.poll_channels(ui.ctx());

        egui::Panel::top("status_bar_space").show(ui, |ui| {
            ui.set_height(24.0);
        });

        if self.token.is_some()
            && self.current_user.is_none()
            && self.me_rx.is_none()
            && !self.me_loading
            && self.me_error.is_none()
        {
            let ctx = ui.ctx().clone();
            self.fetch_me(&ctx);
        }

        let mut nav_clicked: Option<NavTab> = None;
        let show_admin = self.is_manager();
        let current = self.current_tab();
        egui::Panel::bottom("bottom_nav").show(ui, |ui| {
            bottom_nav(ui, current, show_admin, &mut nav_clicked);
        });
        if let Some(tab) = nav_clicked {
            let ctx = ui.ctx().clone();
            self.navigate(tab, &ctx);
        }

        match self.screen {
            Screen::Home => self.home_ui(ui),
            Screen::Detail => self.detail_ui(ui),
            Screen::Login => self.login_ui(ui),
            Screen::Account => self.account_ui(ui),
            Screen::MyPosts => self.my_posts_ui(ui),
            Screen::ShareForm => self.share_ui(ui),
            Screen::Profile => self.profile_ui(ui),
            Screen::Admin => self.admin_ui(ui),
        }

        if self.posts_loading
            || self.detail_loading
            || self.me_loading
            || self.login_loading
            || self.my_posts_loading
            || self.profile_loading
        {
            ui.ctx().request_repaint_after(Duration::from_millis(250));
        }
    }
}

#[cfg(target_os = "android")]
#[unsafe(no_mangle)]
fn android_main(app: winit::platform::android::activity::AndroidApp) {
    android_logger::init_once(
        android_logger::Config::default().with_max_level(log::LevelFilter::Info),
    );
    let data_dir = app
        .internal_data_path()
        .map(|p| p.to_string_lossy().into_owned());
    let options = eframe::NativeOptions {
        android_app: Some(app),
        ..Default::default()
    };
    eframe::run_native(
        "Lightcode",
        options,
        Box::new(move |cc| {
            Ok(Box::new(LightcodeApp::new_with_dir(
                cc,
                data_dir.clone(),
            )))
        }),
    )
    .unwrap();
}

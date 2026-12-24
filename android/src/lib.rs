use std::sync::mpsc::{Receiver, channel};
use std::time::{Duration, Instant};

use eframe::egui;
use egui::{
    Align, Color32, CornerRadius, FontData, FontDefinitions, FontFamily, Layout, Margin, Pos2,
    Rect, RichText, Sense, Stroke, TextureHandle, Vec2,
};
use serde::Deserialize;

const API_BASE: &str = "https://xlightcode.vercel.app";
const APP_VERSION: &str = "dev-0.00";

// Material 3 dark tonal palet (web ile ayni tokenlar)
const SURFACE: Color32 = Color32::from_rgb(0x11, 0x13, 0x1f);
const SURFACE_CONTAINER_LOWEST: Color32 = Color32::from_rgb(0x08, 0x0a, 0x12);
const SURFACE_CONTAINER_LOW: Color32 = Color32::from_rgb(0x14, 0x16, 0x24);
const SURFACE_CONTAINER: Color32 = Color32::from_rgb(0x19, 0x1c, 0x2c);
const SURFACE_CONTAINER_HIGH: Color32 = Color32::from_rgb(0x23, 0x26, 0x39);
const SURFACE_CONTAINER_HIGHEST: Color32 = Color32::from_rgb(0x2e, 0x32, 0x47);
const PRIMARY: Color32 = Color32::from_rgb(0xb9, 0xc6, 0xff);
const ON_PRIMARY_CONTAINER: Color32 = Color32::from_rgb(0xdd, 0xe4, 0xff);
const PRIMARY_CONTAINER: Color32 = Color32::from_rgb(0x29, 0x3f, 0xa3);
const ON_SURFACE: Color32 = Color32::from_rgb(0xe4, 0xe6, 0xf2);
const ON_SURFACE_VARIANT: Color32 = Color32::from_rgb(0xc4, 0xc6, 0xd8);
const OUTLINE_VARIANT_50: Color32 = Color32::from_rgb(0x33, 0x35, 0x47);
const ERROR_CONTAINER: Color32 = Color32::from_rgb(0x93, 0x00, 0x0a);
const ON_ERROR_CONTAINER: Color32 = Color32::from_rgb(0xff, 0xda, 0xd6);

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
    slug: String,
    title: String,
    script_type: String,
    views: i64,
    like_count: i64,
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
struct ApiDetail {
    title: String,
    description: String,
    script_type: String,
    views: i64,
    like_count: i64,
    created_at: String,
    author: ApiAuthor,
    files: Vec<ApiFile>,
    variables: Vec<ApiVariable>,
    likers: Vec<ApiAuthor>,
}

#[derive(PartialEq, Clone, Copy)]
enum Screen {
    Home,
    Detail,
}

pub struct LightcodeApp {
    screen: Screen,
    search: String,
    posts: Option<Vec<ApiPost>>,
    posts_error: Option<String>,
    posts_loading: bool,
    posts_rx: Option<Receiver<Result<Vec<ApiPost>, String>>>,
    detail: Option<ApiDetail>,
    detail_error: Option<String>,
    detail_loading: bool,
    detail_rx: Option<Receiver<Result<ApiDetail, String>>>,
    selected_file: usize,
    logo: Option<TextureHandle>,
    last_repaint: Instant,
}

fn fetch_json<T: serde::de::DeserializeOwned>(url: &str) -> Result<T, String> {
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(15))
        .build();
    let resp = agent
        .get(url)
        .call()
        .map_err(|e| format!("Baglanti hatasi: {e}"))?;
    resp.into_json::<T>()
        .map_err(|e| format!("Veri okunamadi: {e}"))
}

fn script_label(value: &str) -> &str {
    match value {
        "bdscript2" => "BDScript 2",
        "bdscript-unstable" => "BDScript Unstable",
        _ => "BDScript",
    }
}

fn display_name(author: &ApiAuthor) -> &str {
    author.global_name.as_deref().unwrap_or(&author.username)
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

fn avatar(ui: &mut egui::Ui, author: &ApiAuthor, size: f32) {
    let rect = ui.allocate_response(Vec2::splat(size), Sense::hover()).rect;
    let center = rect.center();
    ui.painter()
        .circle_filled(center, size / 2.0, PRIMARY_CONTAINER);
    let initial = display_name(author)
        .chars()
        .next()
        .unwrap_or('L')
        .to_uppercase()
        .to_string();
    ui.painter().text(
        center,
        Align2_CENTER,
        initial,
        egui::FontId::proportional(size * 0.45),
        ON_PRIMARY_CONTAINER,
    );
}

const Align2_CENTER: egui::Align2 = egui::Align2::CENTER_CENTER;

fn logo_image(ui: &mut egui::Ui, logo: &Option<TextureHandle>, size: f32) {
    let rect = ui.allocate_response(Vec2::splat(size), Sense::hover()).rect;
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
        .inner_margin(Margin::same(16))
}

impl LightcodeApp {
    pub fn new(cc: &eframe::CreationContext<'_>) -> Self {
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

        Self {
            screen: Screen::Home,
            search: String::new(),
            posts: None,
            posts_error: None,
            posts_loading: false,
            posts_rx: None,
            detail: None,
            detail_error: None,
            detail_loading: false,
            detail_rx: None,
            selected_file: 0,
            logo,
            last_repaint: Instant::now(),
        }
    }

    fn fetch_posts(&mut self, ctx: &egui::Context) {
        if self.posts_loading {
            return;
        }
        self.posts_loading = true;
        self.posts_error = None;
        let (tx, rx) = channel();
        self.posts_rx = Some(rx);
        let ctx = ctx.clone();
        std::thread::spawn(move || {
            let result = fetch_json::<Vec<ApiPost>>(&format!("{API_BASE}/api/posts"));
            let _ = tx.send(result);
            ctx.request_repaint();
        });
    }

    fn open_detail(&mut self, slug: String, ctx: &egui::Context) {
        self.screen = Screen::Detail;
        self.detail = None;
        self.detail_error = None;
        self.detail_loading = true;
        self.selected_file = 0;
        let (tx, rx) = channel();
        self.detail_rx = Some(rx);
        let ctx = ctx.clone();
        std::thread::spawn(move || {
            let result =
                fetch_json::<ApiDetail>(&format!("{API_BASE}/api/posts/{slug}"));
            let _ = tx.send(result);
            ctx.request_repaint();
        });
    }

    fn poll_channels(&mut self) {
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
                }
                Ok(Err(e)) => {
                    self.detail_error = Some(e);
                    self.detail_loading = false;
                    self.detail_rx = None;
                }
                Err(_) => {}
            }
        }
        if (self.posts_loading || self.detail_loading)
            && self.last_repaint.elapsed() > Duration::from_millis(300)
        {
            self.last_repaint = Instant::now();
        }
    }

    fn home_ui(&mut self, ui: &mut egui::Ui) {
        let ctx = ui.ctx().clone();
        let mut refresh_posts = false;
        egui::Panel::top("app_bar").show(ui, |ui| {
            ui.horizontal(|ui| {
                logo_image(ui, &self.logo, 36.0);
                ui.vertical(|ui| {
                    ui.horizontal(|ui| {
                        ui.spacing_mut().item_spacing.x = 0.0;
                        ui.label(RichText::new("Light").size(18.0).strong().color(ON_SURFACE));
                        ui.label(
                            RichText::new("code")
                                .size(18.0)
                                .strong()
                                .color(PRIMARY),
                        );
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
            ui.horizontal(|ui| {
                let _ = ui.add_space(2.0);
                ui.label(RichText::new("Kod ara").color(ON_SURFACE_VARIANT));
            });
            ui.add(
                egui::TextEdit::singleline(&mut self.search)
                    .hint_text("Kod ara...")
                    .desired_width(f32::INFINITY),
            );
        });

        if refresh_posts {
            self.fetch_posts(&ctx);
        }

        let mut clicked_slug: Option<String> = None;
        let mut retry_posts = false;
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
                    let empty = match &self.posts {
                        Some(posts) => {
                            let filtered: Vec<&ApiPost> = posts
                                .iter()
                                .filter(|p| {
                                    query.is_empty()
                                        || p.title.to_lowercase().contains(&query)
                                        || p.author.username.to_lowercase().contains(&query)
                                        || script_label(&p.script_type)
                                            .to_lowercase()
                                            .contains(&query)
                                })
                                .collect();
                            filtered.is_empty()
                        }
                        None => true,
                    };
                    if empty {
                        ui.vertical_centered(|ui| {
                            ui.add_space(48.0);
                            let rect = ui
                                .allocate_response(Vec2::splat(56.0), Sense::hover())
                                .rect;
                            draw_heart(ui, rect.center(), 56.0, ON_SURFACE_VARIANT);
                            ui.label(
                                RichText::new("Kod bulunamadı")
                                    .size(18.0)
                                    .strong()
                                    .color(ON_SURFACE),
                            );
                            ui.label(
                                RichText::new("Arama sonucuna uygun kod yok.")
                                    .color(ON_SURFACE_VARIANT),
                            );
                        });
                        return;
                    }
                    if let Some(posts) = &self.posts {
                        for post in posts {
                            if !query.is_empty()
                                && !post.title.to_lowercase().contains(&query)
                                && !post.author.username.to_lowercase().contains(&query)
                                && !script_label(&post.script_type)
                                    .to_lowercase()
                                    .contains(&query)
                            {
                                continue;
                            }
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
                                            Sense::hover(),
                                        )
                                        .rect;
                                    draw_heart(ui, rect.center(), 16.0, PRIMARY);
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
                    }
                });
        });

        if retry_posts {
            self.fetch_posts(&ctx);
        }
        if let Some(slug) = clicked_slug {
            self.open_detail(slug, &ctx);
        }
    }

    fn detail_ui(&mut self, ui: &mut egui::Ui) {
        let mut go_back = false;
        egui::Panel::top("detail_bar").show(ui, |ui| {
            ui.horizontal(|ui| {
                if ui
                    .button(RichText::new("Geri").color(PRIMARY))
                    .clicked()
                {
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

        egui::CentralPanel::default().show(ui, |ui| {
            let mut selected = self.selected_file;
            let mut copy_content: Option<String> = None;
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
                            });
                        return;
                    }
                    let Some(detail) = &self.detail else {
                        return;
                    };
                    ui.label(
                        RichText::new(&detail.title)
                            .size(24.0)
                            .strong()
                            .color(ON_SURFACE),
                    );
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
                        let rect =
                            ui.allocate_response(Vec2::new(18.0, 18.0), Sense::hover()).rect;
                        draw_heart(ui, rect.center(), 16.0, PRIMARY);
                        ui.label(
                            RichText::new(detail.like_count.to_string())
                                .size(13.0)
                                .color(ON_SURFACE_VARIANT),
                        );
                        ui.label(
                            RichText::new(format!(
                                "{} görüntülenme",
                                detail.views
                            ))
                            .size(13.0)
                            .color(ON_SURFACE_VARIANT),
                        );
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
                                RichText::new(&detail.description)
                                    .color(ON_SURFACE),
                            );
                        });
                    }
                    if !detail.variables.is_empty() {
                        ui.add_space(10.0);
                        card_frame().show(ui, |ui| {
                            ui.label(
                                RichText::new("Değişkenler")
                                    .size(16.0)
                                    .strong()
                                    .color(PRIMARY),
                            );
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
                    if !detail.likers.is_empty() {
                        ui.add_space(10.0);
                        card_frame().show(ui, |ui| {
                            ui.label(
                                RichText::new(format!(
                                    "Kalp Atanlar ({})",
                                    detail.likers.len()
                                ))
                                .size(16.0)
                                .strong()
                                .color(PRIMARY),
                            );
                            for liker in &detail.likers {
                                ui.horizontal(|ui| {
                                    avatar(ui, liker, 32.0);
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
                                });
                            }
                        });
                    }
                    ui.add_space(12.0);
                    ui.label(
                        RichText::new("Dosyalar")
                            .size(18.0)
                            .strong()
                            .color(ON_SURFACE),
                    );
                    ui.horizontal(|ui| {
                        for (i, file) in detail.files.iter().enumerate() {
                            if ui
                                .selectable_label(i == selected, &file.filename)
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
                                .font(egui::TextStyle::Monospace)
                                .desired_width(f32::INFINITY)
                                .desired_rows(14),
                        );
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
    }
}

impl eframe::App for LightcodeApp {
    fn ui(&mut self, ui: &mut egui::Ui, _frame: &mut eframe::Frame) {
        self.poll_channels();

        egui::Panel::top("status_bar_space").show(ui, |ui| {
            ui.set_height(24.0);
        });

        if self.screen == Screen::Home {
            if self.posts.is_none()
                && !self.posts_loading
                && self.posts_error.is_none()
            {
                let ctx = ui.ctx().clone();
                self.fetch_posts(&ctx);
            }
            self.home_ui(ui);
        } else {
            self.detail_ui(ui);
        }

        if self.posts_loading || self.detail_loading {
            ui.ctx()
                .request_repaint_after(Duration::from_millis(250));
        }
    }
}

#[cfg(target_os = "android")]
#[unsafe(no_mangle)]
fn android_main(app: winit::platform::android::activity::AndroidApp) {
    android_logger::init_once(
        android_logger::Config::default().with_max_level(log::LevelFilter::Info),
    );
    let options = eframe::NativeOptions {
        android_app: Some(app),
        ..Default::default()
    };
    eframe::run_native(
        "Lightcode",
        options,
        Box::new(|cc| Ok(Box::new(LightcodeApp::new(cc)))),
    )
    .unwrap();
}

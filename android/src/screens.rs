use super::*;

fn role_label(role: &str) -> &str {
    match role {
        "admin" => "Yönetici",
        "moderator" => "Moderatör",
        _ => "Üye",
    }
}

impl LightcodeApp {
    pub(super) fn navigate(&mut self, tab: NavTab, ctx: &egui::Context) {
        match tab {
            NavTab::Home => self.screen = Screen::Home,
            NavTab::MyPosts => {
                if self.token.is_some() {
                    self.screen = Screen::MyPosts;
                    if self.my_posts.is_none()
                        && self.my_posts_rx.is_none()
                        && !self.my_posts_loading
                    {
                        self.fetch_my_posts(ctx);
                    }
                } else {
                    self.screen = Screen::Login;
                }
            }
            NavTab::Share => {
                if self.token.is_some() {
                    self.reset_share_form();
                    self.screen = Screen::ShareForm;
                } else {
                    self.screen = Screen::Login;
                }
            }
            NavTab::Account => {
                self.screen = Screen::Account;
                if self.token.is_some()
                    && self.current_user.is_none()
                    && self.me_rx.is_none()
                    && !self.me_loading
                {
                    self.fetch_me(ctx);
                }
            }
            NavTab::Admin => {
                if self.is_manager() {
                    self.screen = Screen::Admin;
                    if self.admin_users.is_none() && self.admin_users_rx.is_none() {
                        self.fetch_admin_users(ctx);
                    }
                    if self.admin_posts.is_none() && self.admin_posts_rx.is_none() {
                        self.fetch_admin_posts(ctx);
                    }
                } else if self.token.is_some() {
                    self.screen = Screen::Account;
                } else {
                    self.screen = Screen::Login;
                }
            }
        }
    }

    pub(super) fn fetch_me(&mut self, ctx: &egui::Context) {
        if self.me_rx.is_some() {
            return;
        }
        let Some(token) = self.token.clone() else { return };
        self.me_loading = true;
        self.me_error = None;
        self.me_rx = Some(spawn_req(ctx, move || {
            http_json::<MeResponse>(
                "GET",
                &format!("{API_BASE}/api/mobile/me"),
                Some(&token),
                None,
            )
        }));
    }

    fn login_submit(&mut self, ctx: &egui::Context) {
        if self.login_rx.is_some() {
            return;
        }
        let code = self.login_code_input.replace(' ', "");
        if code.len() != 8 {
            self.login_error = Some("Kod 8 haneli olmalı.".to_string());
            return;
        }
        self.login_loading = true;
        self.login_error = None;
        self.login_rx = Some(spawn_req(ctx, move || {
            http_json::<LoginResponse>(
                "POST",
                &format!("{API_BASE}/api/mobile/auth/code"),
                None,
                Some(serde_json::json!({ "code": code })),
            )
        }));
    }

    fn logout_submit(&mut self, ctx: &egui::Context) {
        if self.logout_rx.is_some() {
            return;
        }
        let token = self.token.clone();
        self.logout_rx = Some(spawn_req(ctx, move || {
            http_json::<Value>(
                "POST",
                &format!("{API_BASE}/api/mobile/auth/logout"),
                token.as_deref(),
                Some(serde_json::json!({})),
            )
        }));
    }

    fn delete_account_submit(&mut self, ctx: &egui::Context) {
        if self.delete_account_rx.is_some() {
            return;
        }
        let token = self.token.clone();
        self.delete_account_rx = Some(spawn_req(ctx, move || {
            http_json::<Value>(
                "DELETE",
                &format!("{API_BASE}/api/mobile/me"),
                token.as_deref(),
                None,
            )
        }));
    }

    pub(super) fn fetch_my_posts(&mut self, ctx: &egui::Context) {
        if self.my_posts_rx.is_some() {
            return;
        }
        let Some(token) = self.token.clone() else { return };
        self.my_posts_loading = true;
        self.my_posts_error = None;
        self.my_posts_rx = Some(spawn_req(ctx, move || {
            http_json::<Vec<ApiPost>>(
                "GET",
                &format!("{API_BASE}/api/mobile/posts"),
                Some(&token),
                None,
            )
        }));
    }

    fn my_post_delete(&mut self, ctx: &egui::Context, post_id: String) {
        if self.delete_post_rx.is_some() {
            return;
        }
        let token = self.token.clone();
        self.delete_post_rx = Some(spawn_req(ctx, move || {
            http_json::<OkResponse>(
                "DELETE",
                &format!("{API_BASE}/api/mobile/posts/{post_id}"),
                token.as_deref(),
                None,
            )
        }));
    }

    fn fetch_edit_detail(&mut self, ctx: &egui::Context, slug: String) {
        if self.edit_detail_rx.is_some() {
            return;
        }
        let token = self.token.clone();
        self.edit_detail_rx = Some(spawn_req(ctx, move || {
            http_json::<ApiDetail>(
                "GET",
                &format!("{API_BASE}/api/posts/{slug}"),
                token.as_deref(),
                None,
            )
        }));
    }

    pub(super) fn reset_share_form(&mut self) {
        self.form_title.clear();
        self.form_desc.clear();
        self.form_script_idx = 0;
        self.form_files = vec![ShareFileRow {
            filename: "main.bds".to_string(),
            content: String::new(),
        }];
        self.form_vars.clear();
        self.editing_post_id = None;
        self.share_error = None;
    }

    pub(super) fn populate_form_from_detail(&mut self, detail: &ApiDetail) {
        self.editing_post_id = Some(detail.id.clone());
        self.form_title = detail.title.clone();
        self.form_desc = detail.description.clone();
        self.form_script_idx = script_index(&detail.script_type);
        self.form_files = detail
            .files
            .iter()
            .map(|f| ShareFileRow {
                filename: f.filename.clone(),
                content: f.content.clone(),
            })
            .collect();
        if self.form_files.is_empty() {
            self.form_files.push(ShareFileRow {
                filename: "main.bds".to_string(),
                content: String::new(),
            });
        }
        self.form_vars = detail
            .variables
            .iter()
            .map(|v| (v.variable.clone(), v.value.clone()))
            .collect();
        self.share_error = None;
    }

    fn share_submit(&mut self, ctx: &egui::Context) {
        if self.share_loading {
            return;
        }
        let Some(token) = self.token.clone() else { return };
        let payload = serde_json::json!({
            "title": self.form_title,
            "description": self.form_desc,
            "scriptType": script_value(self.form_script_idx),
            "files": self.form_files.iter().map(|f| serde_json::json!({
                "filename": f.filename,
                "content": f.content,
            })).collect::<Vec<_>>(),
            "variables": self.form_vars.iter()
                .filter(|(n, v)| !n.trim().is_empty() || !v.trim().is_empty())
                .map(|(n, v)| serde_json::json!({ "variable": n, "value": v }))
                .collect::<Vec<_>>(),
        });
        let editing = self.editing_post_id.clone();
        self.share_loading = true;
        self.share_error = None;
        self.share_rx = Some(spawn_req(ctx, move || match editing {
            Some(id) => http_json::<CreatePostResponse>(
                "PUT",
                &format!("{API_BASE}/api/mobile/posts/{id}"),
                Some(&token),
                Some(payload),
            ),
            None => http_json::<CreatePostResponse>(
                "POST",
                &format!("{API_BASE}/api/mobile/posts"),
                Some(&token),
                Some(payload),
            ),
        }));
    }

    pub(super) fn open_profile(&mut self, username: String, ctx: &egui::Context) {
        self.screen = Screen::Profile;
        self.profile = None;
        self.profile_error = None;
        self.profile_loading = true;
        let token = self.token.clone();
        self.profile_rx = Some(spawn_req(ctx, move || {
            http_json::<ApiProfile>(
                "GET",
                &format!("{API_BASE}/api/mobile/users/{username}"),
                token.as_deref(),
                None,
            )
        }));
    }

    pub(super) fn fetch_admin_users(&mut self, ctx: &egui::Context) {
        if self.admin_users_rx.is_some() {
            return;
        }
        let Some(token) = self.token.clone() else { return };
        self.admin_users_loading = true;
        self.admin_users_rx = Some(spawn_req(ctx, move || {
            http_json::<Vec<AdminUser>>(
                "GET",
                &format!("{API_BASE}/api/mobile/admin/users"),
                Some(&token),
                None,
            )
        }));
    }

    pub(super) fn fetch_admin_posts(&mut self, ctx: &egui::Context) {
        if self.admin_posts_rx.is_some() {
            return;
        }
        let Some(token) = self.token.clone() else { return };
        self.admin_posts_loading = true;
        self.admin_posts_rx = Some(spawn_req(ctx, move || {
            http_json::<Vec<ApiPost>>(
                "GET",
                &format!("{API_BASE}/api/mobile/admin/posts"),
                Some(&token),
                None,
            )
        }));
    }

    fn admin_patch_user(&mut self, ctx: &egui::Context, user_id: String, body: Value) {
        if self.admin_action_rx.is_some() {
            return;
        }
        let token = self.token.clone();
        self.admin_error = None;
        self.admin_action_rx = Some(spawn_req(ctx, move || {
            http_json::<Value>(
                "PATCH",
                &format!("{API_BASE}/api/mobile/admin/users/{user_id}"),
                token.as_deref(),
                Some(body),
            )
        }));
    }

    fn admin_patch_post(&mut self, ctx: &egui::Context, post_id: String, body: Value) {
        if self.admin_action_rx.is_some() {
            return;
        }
        let token = self.token.clone();
        self.admin_error = None;
        self.admin_action_rx = Some(spawn_req(ctx, move || {
            http_json::<Value>(
                "PATCH",
                &format!("{API_BASE}/api/mobile/admin/posts/{post_id}"),
                token.as_deref(),
                Some(body),
            )
        }));
    }

    fn admin_delete_post(&mut self, ctx: &egui::Context, post_id: String) {
        if self.admin_action_rx.is_some() {
            return;
        }
        let token = self.token.clone();
        self.admin_error = None;
        self.admin_action_rx = Some(spawn_req(ctx, move || {
            http_json::<Value>(
                "DELETE",
                &format!("{API_BASE}/api/mobile/posts/{post_id}"),
                token.as_deref(),
                None,
            )
        }));
    }

    pub(super) fn login_ui(&mut self, ui: &mut egui::Ui) {
        let ctx = ui.ctx().clone();
        let mut go_back = false;
        let mut go_account = false;
        let mut submit_login = false;
        egui::Panel::top("login_bar").show(ui, |ui| {
            if ui.button(RichText::new("Geri").color(PRIMARY)).clicked() {
                go_back = true;
            }
        });
        egui::CentralPanel::default().show(ui, |ui| {
            egui::ScrollArea::vertical()
                .auto_shrink([false, false])
                .show(ui, |ui| {
                    ui.vertical_centered(|ui| {
                        let rect = ui
                            .allocate_response(Vec2::splat(64.0), egui::Sense::hover())
                            .rect;
                        draw_heart(ui, rect.center(), 64.0, PRIMARY);
                        ui.label(
                            RichText::new("Giriş Yap")
                                .size(26.0)
                                .strong()
                                .color(ON_SURFACE),
                        );
                        ui.label(
                            RichText::new("Lightcode hesabınla devam et")
                                .color(ON_SURFACE_VARIANT),
                        );
                    });
                    ui.add_space(14.0);
                    if self.current_user.is_some() {
                        card_frame().show(ui, |ui| {
                            ui.label(
                                RichText::new("Zaten giriş yaptın.")
                                    .strong()
                                    .color(ON_SURFACE),
                            );
                            if ui
                                .button(RichText::new("Hesabıma Git").color(PRIMARY))
                                .clicked()
                            {
                                go_account = true;
                            }
                        });
                        return;
                    }
                    card_frame().show(ui, |ui| {
                        ui.label(RichText::new("Nasıl giriş yapılır?").strong().color(ON_SURFACE));
                        ui.label(RichText::new("1. Tarayıcıdan siteye Discord ile giriş yap.").color(ON_SURFACE_VARIANT));
                        ui.label(RichText::new("2. Hesabım sayfasındaki Mobil Uygulama Girişi bölümünden kod üret.").color(ON_SURFACE_VARIANT));
                        ui.label(RichText::new("3. 8 haneli kodu aşağıya yaz.").color(ON_SURFACE_VARIANT));
                    });
                    ui.add_space(10.0);
                    ui.add(
                        egui::TextEdit::singleline(&mut self.login_code_input)
                            .hint_text("1234 5678")
                            .desired_width(f32::INFINITY),
                    );
                    if let Some(err) = &self.login_error {
                        ui.add_space(8.0);
                        egui::Frame::new()
                            .fill(ERROR_CONTAINER)
                            .corner_radius(CornerRadius::same(16))
                            .inner_margin(Margin::same(12))
                            .show(ui, |ui| {
                                ui.label(RichText::new(err.clone()).color(ON_ERROR_CONTAINER));
                            });
                    }
                    ui.add_space(12.0);
                    let label = if self.login_loading { "Giriş Yapılıyor..." } else { "Giriş Yap" };
                    if ui
                        .add(
                            egui::Button::new(
                                RichText::new(label).strong().color(ON_PRIMARY),
                            )
                            .fill(PRIMARY),
                        )
                        .clicked()
                    {
                        submit_login = true;
                    }
                });
        });
        if go_back {
            self.screen = Screen::Home;
        }
        if go_account {
            self.screen = Screen::Account;
        }
        if submit_login {
            self.login_submit(&ctx);
        }
    }

    pub(super) fn account_ui(&mut self, ui: &mut egui::Ui) {
        let ctx = ui.ctx().clone();
        let mut refresh_me = false;
        let mut go_login = false;
        let mut go_my_posts = false;
        let mut go_share = false;
        let mut go_admin = false;
        let mut do_logout = false;
        let mut set_confirm = false;
        let mut cancel_confirm = false;
        let mut do_delete = false;

        egui::Panel::top("account_bar").show(ui, |ui| {
            ui.horizontal(|ui| {
                ui.label(
                    RichText::new("Hesabım")
                        .size(20.0)
                        .strong()
                        .color(ON_SURFACE),
                );
                ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                    if self.token.is_some()
                        && ui.button(RichText::new("Yenile").color(PRIMARY)).clicked()
                    {
                        refresh_me = true;
                    }
                });
            });
        });

        egui::CentralPanel::default().show(ui, |ui| {
            egui::ScrollArea::vertical()
                .auto_shrink([false, false])
                .show(ui, |ui| {
                    if self.token.is_none() {
                        card_frame().show(ui, |ui| {
                            ui.label(
                                RichText::new("Giriş yapmalısın")
                                    .size(18.0)
                                    .strong()
                                    .color(ON_SURFACE),
                            );
                            ui.label(
                                RichText::new("Kod paylaşmak, beğenmek ve yorum yapmak için hesabınla giriş yap.")
                                    .color(ON_SURFACE_VARIANT),
                            );
                            if ui
                                .add(
                                    egui::Button::new(
                                        RichText::new("Giriş Yap").strong().color(ON_PRIMARY),
                                    )
                                    .fill(PRIMARY),
                                )
                                .clicked()
                            {
                                go_login = true;
                            }
                        });
                        return;
                    }
                    let Some(user) = &self.current_user else {
                        if let Some(err) = &self.me_error {
                            egui::Frame::new()
                                .fill(ERROR_CONTAINER)
                                .corner_radius(CornerRadius::same(24))
                                .inner_margin(Margin::same(16))
                                .show(ui, |ui| {
                                    ui.label(RichText::new(err.clone()).color(ON_ERROR_CONTAINER));
                                    if ui.button(RichText::new("Tekrar dene").strong()).clicked() {
                                        refresh_me = true;
                                    }
                                });
                        } else {
                            ui.vertical_centered(|ui| {
                                ui.spinner();
                                ui.label(
                                    RichText::new("Hesap yükleniyor...")
                                        .color(ON_SURFACE_VARIANT),
                                );
                            });
                        }
                        return;
                    };

                    let stats = self.me_stats.clone().unwrap_or_default();
                    let username = user.username.clone();
                    let display = me_display_name(user).to_string();
                    let role = user.role.clone();
                    let can_share = user.can_share;
                    let created_part = user.created_at.split('T').next().unwrap_or("").to_string();

                    card_frame().show(ui, |ui| {
                        ui.horizontal(|ui| {
                            initials_avatar(ui, &display, 56.0, PRIMARY_CONTAINER, ON_PRIMARY_CONTAINER);
                            ui.vertical(|ui| {
                                ui.label(RichText::new(&display).size(20.0).strong().color(ON_SURFACE));
                                ui.label(RichText::new(format!("@{username}")).color(ON_SURFACE_VARIANT));
                                egui::Frame::new()
                                    .fill(PRIMARY_CONTAINER)
                                    .corner_radius(CornerRadius::same(255))
                                    .inner_margin(Margin::same(4))
                                    .show(ui, |ui| {
                                        ui.label(
                                            RichText::new(role_label(&role))
                                                .size(12.0)
                                                .strong()
                                                .color(ON_PRIMARY_CONTAINER),
                                        );
                                    });
                            });
                        });
                    });
                    ui.add_space(10.0);

                    ui.columns(2, |cols| {
                        let cells: [(i64, &str); 4] = [
                            (stats.post_count, "Kodlarım"),
                            (stats.published_count, "Yayında"),
                            (stats.total_views, "Görüntülenme"),
                            (stats.total_likes, "Beğeni"),
                        ];
                        for (i, (value, label)) in cells.iter().enumerate() {
                            let col = &mut cols[i % 2];
                            egui::Frame::new()
                                .fill(SURFACE_CONTAINER_LOW)
                                .stroke(Stroke::new(1.0, OUTLINE_VARIANT_50))
                                .corner_radius(CornerRadius::same(20))
                                .inner_margin(Margin::same(12))
                                .show(col, |ui| {
                                    ui.label(RichText::new(value.to_string()).size(22.0).strong().color(PRIMARY));
                                    ui.label(RichText::new(*label).size(12.0).color(ON_SURFACE_VARIANT));
                                });
                            col.add_space(8.0);
                        }
                    });
                    ui.add_space(6.0);

                    card_frame().show(ui, |ui| {
                        ui.horizontal(|ui| {
                            ui.label(RichText::new("Kod paylaşma").color(ON_SURFACE_VARIANT));
                            ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                                let open = can_share || role != "user";
                                ui.label(
                                    RichText::new(if open { "Açık" } else { "Kapalı" })
                                        .strong()
                                        .color(if open { PRIMARY } else { ERROR_LIGHT }),
                                );
                            });
                        });
                        ui.label(RichText::new(format!("Katılma: {created_part}")).size(13.0).color(ON_SURFACE_VARIANT));
                    });
                    ui.add_space(10.0);

                    if ui
                        .add(egui::Button::new(RichText::new("Kodlarım").color(ON_SURFACE)).fill(SURFACE_CONTAINER_HIGH))
                        .clicked()
                    {
                        go_my_posts = true;
                    }
                    ui.add_space(8.0);
                    if ui
                        .add(
                            egui::Button::new(RichText::new("Kod Paylaş").strong().color(ON_PRIMARY))
                                .fill(PRIMARY),
                        )
                        .clicked()
                    {
                        go_share = true;
                    }
                    if role != "user" {
                        ui.add_space(8.0);
                        if ui
                            .button(RichText::new("Yönetim Paneli").color(PRIMARY))
                            .clicked()
                        {
                            go_admin = true;
                        }
                    }
                    ui.add_space(14.0);
                    card_frame().show(ui, |ui| {
                        ui.label(RichText::new("Mobil Giriş").strong().color(ON_SURFACE));
                        ui.label(
                            RichText::new("Başka bir cihaza giriş için webde Hesabım sayfasından yeni kod üretip o cihazda kullanabilirsin. Bu cihazdaki oturumun 30 gün geçerlidir.")
                                .size(13.0)
                                .color(ON_SURFACE_VARIANT),
                        );
                    });
                    ui.add_space(10.0);
                    if ui.button(RichText::new("Çıkış Yap").color(ON_SURFACE)).clicked() {
                        do_logout = true;
                    }
                    ui.add_space(10.0);
                    card_frame().show(ui, |ui| {
                        ui.label(RichText::new("Tehlikeli Bölge").strong().color(ERROR_LIGHT));
                        ui.label(
                            RichText::new("Hesabını silersen paylaştığın tüm kodlar da kalıcı olarak silinir.")
                                .size(13.0)
                                .color(ON_SURFACE_VARIANT),
                        );
                        if self.confirm_delete_account {
                            ui.label(RichText::new("Emin misin? Bu işlem geri alınamaz.").color(ON_ERROR_CONTAINER));
                            ui.horizontal(|ui| {
                                if ui.button(RichText::new("Vazgeç").color(PRIMARY)).clicked() {
                                    cancel_confirm = true;
                                }
                                if ui.button(RichText::new("Evet, Hesabı Sil").color(ERROR_LIGHT)).clicked() {
                                    do_delete = true;
                                }
                            });
                        } else if ui.button(RichText::new("Hesabı Sil").color(ERROR_LIGHT)).clicked() {
                            set_confirm = true;
                        }
                    });
                });
        });

        if refresh_me {
            self.me_error = None;
            self.fetch_me(&ctx);
        }
        if go_login {
            self.screen = Screen::Login;
        }
        if go_my_posts {
            self.screen = Screen::MyPosts;
            if self.my_posts.is_none() && self.my_posts_rx.is_none() {
                self.fetch_my_posts(&ctx);
            }
        }
        if go_share {
            self.reset_share_form();
            self.screen = Screen::ShareForm;
        }
        if go_admin {
            self.screen = Screen::Admin;
            if self.admin_users.is_none() && self.admin_users_rx.is_none() {
                self.fetch_admin_users(&ctx);
            }
            if self.admin_posts.is_none() && self.admin_posts_rx.is_none() {
                self.fetch_admin_posts(&ctx);
            }
        }
        if do_logout {
            self.logout_submit(&ctx);
        }
        if set_confirm {
            self.confirm_delete_account = true;
        }
        if cancel_confirm {
            self.confirm_delete_account = false;
        }
        if do_delete {
            self.delete_account_submit(&ctx);
        }
    }

    pub(super) fn my_posts_ui(&mut self, ui: &mut egui::Ui) {
        let ctx = ui.ctx().clone();
        if self.token.is_some()
            && self.my_posts.is_none()
            && self.my_posts_rx.is_none()
            && !self.my_posts_loading
            && self.my_posts_error.is_none()
        {
            self.fetch_my_posts(&ctx);
        }

        let mut go_login = false;
        let mut go_share_new = false;
        let mut refresh = false;
        let mut open_slug: Option<String> = None;
        let mut edit_slug: Option<String> = None;
        let mut delete_id: Option<String> = None;
        let mut set_confirm: Option<String> = None;
        let mut clear_confirm = false;

        egui::Panel::top("my_posts_bar").show(ui, |ui| {
            ui.horizontal(|ui| {
                ui.label(RichText::new("Kodlarım").size(20.0).strong().color(ON_SURFACE));
                ui.with_layout(Layout::right_to_left(Align::Center), |ui| {
                    if ui.button(RichText::new("Yenile").color(PRIMARY)).clicked() {
                        refresh = true;
                    }
                });
            });
        });

        egui::CentralPanel::default().show(ui, |ui| {
            egui::ScrollArea::vertical()
                .auto_shrink([false, false])
                .show(ui, |ui| {
                    if self.token.is_none() {
                        card_frame().show(ui, |ui| {
                            ui.label(RichText::new("Giriş yapmalısın").strong().color(ON_SURFACE));
                            if ui.button(RichText::new("Giriş Yap").color(PRIMARY)).clicked() {
                                go_login = true;
                            }
                        });
                        return;
                    }
                    if self.my_posts_loading && self.my_posts.is_none() {
                        ui.vertical_centered(|ui| {
                            ui.spinner();
                            ui.label(RichText::new("Kodların yükleniyor...").color(ON_SURFACE_VARIANT));
                        });
                        return;
                    }
                    if let Some(err) = &self.my_posts_error {
                        if self.my_posts.is_none() {
                            egui::Frame::new()
                                .fill(ERROR_CONTAINER)
                                .corner_radius(CornerRadius::same(24))
                                .inner_margin(Margin::same(16))
                                .show(ui, |ui| {
                                    ui.label(RichText::new(err.clone()).color(ON_ERROR_CONTAINER));
                                    if ui.button(RichText::new("Tekrar dene").strong()).clicked() {
                                        refresh = true;
                                    }
                                });
                            return;
                        }
                    }
                    let Some(posts) = &self.my_posts else {
                        return;
                    };
                    if posts.is_empty() {
                        card_frame().show(ui, |ui| {
                            ui.label(RichText::new("Henüz kod paylaşmadın").strong().color(ON_SURFACE));
                            ui.label(RichText::new("İlk kodunu paylaşarak başla.").color(ON_SURFACE_VARIANT));
                            if ui
                                .add(egui::Button::new(RichText::new("Kod Paylaş").strong().color(ON_PRIMARY)).fill(PRIMARY))
                                .clicked()
                            {
                                go_share_new = true;
                            }
                        });
                        return;
                    }
                    for post in posts {
                        let post_id = post.id.clone();
                        let slug = post.slug.clone();
                        card_frame().show(ui, |ui| {
                            ui.horizontal(|ui| {
                                egui::Frame::new()
                                    .fill(if post.status == "hidden" { ERROR_CONTAINER } else { PRIMARY_CONTAINER })
                                    .corner_radius(CornerRadius::same(255))
                                    .inner_margin(Margin::same(4))
                                    .show(ui, |ui| {
                                        ui.label(
                                            RichText::new(if post.status == "hidden" { "Gizli" } else { "Yayında" })
                                                .size(11.0)
                                                .strong()
                                                .color(if post.status == "hidden" { ON_ERROR_CONTAINER } else { ON_PRIMARY_CONTAINER }),
                                        );
                                    });
                                ui.label(RichText::new(script_label(&post.script_type)).size(12.0).color(ON_SURFACE_VARIANT));
                            });
                            ui.label(RichText::new(&post.title).size(16.0).strong().color(ON_SURFACE));
                            ui.label(
                                RichText::new(format!(
                                    "{} görüntülenme · {} beğeni · {} dosya",
                                    post.views, post.like_count, post.file_count
                                ))
                                .size(13.0)
                                .color(ON_SURFACE_VARIANT),
                            );
                            ui.horizontal(|ui| {
                                if ui.button(RichText::new("Aç").color(PRIMARY)).clicked() {
                                    open_slug = Some(slug.clone());
                                }
                                if ui.button(RichText::new("Düzenle").color(PRIMARY)).clicked() {
                                    edit_slug = Some(slug.clone());
                                }
                                if ui.button(RichText::new("Sil").color(ERROR_LIGHT)).clicked() {
                                    set_confirm = Some(post_id.clone());
                                }
                            });
                            if self.confirm_delete_post.as_deref() == Some(post_id.as_str()) {
                                ui.horizontal(|ui| {
                                    ui.label(RichText::new("Bu kod kalıcı silinsin mi?").size(13.0).color(ON_ERROR_CONTAINER));
                                    if ui.button(RichText::new("Vazgeç").color(PRIMARY)).clicked() {
                                        clear_confirm = true;
                                    }
                                    if ui.button(RichText::new("Evet, Sil").color(ERROR_LIGHT)).clicked() {
                                        delete_id = Some(post_id.clone());
                                    }
                                });
                            }
                        });
                        ui.add_space(10.0);
                    }
                });
        });

        if refresh {
            self.my_posts_error = None;
            self.fetch_my_posts(&ctx);
        }
        if go_login {
            self.screen = Screen::Login;
        }
        if go_share_new {
            self.reset_share_form();
            self.screen = Screen::ShareForm;
        }
        if let Some(id) = set_confirm {
            self.confirm_delete_post = Some(id);
        }
        if clear_confirm {
            self.confirm_delete_post = None;
        }
        if let Some(id) = delete_id {
            self.confirm_delete_post = None;
            self.my_post_delete(&ctx, id);
        }
        if let Some(slug) = edit_slug {
            self.my_posts_error = None;
            self.fetch_edit_detail(&ctx, slug);
        }
        if let Some(slug) = open_slug {
            self.open_detail(slug, &ctx);
        }
    }

    pub(super) fn share_ui(&mut self, ui: &mut egui::Ui) {
        let ctx = ui.ctx().clone();
        let mut add_file = false;
        let mut add_var = false;
        let mut remove_file: Option<usize> = None;
        let mut remove_var: Option<usize> = None;
        let mut script_clicked: Option<usize> = None;
        let mut submit = false;

        let editing = self.editing_post_id.is_some();
        egui::Panel::top("share_bar").show(ui, |ui| {
            ui.label(
                RichText::new(if editing { "Kodu Düzenle" } else { "Kod Paylaş" })
                    .size(20.0)
                    .strong()
                    .color(ON_SURFACE),
            );
        });

        egui::CentralPanel::default().show(ui, |ui| {
            egui::ScrollArea::vertical()
                .auto_shrink([false, false])
                .show(ui, |ui| {
                    if let Some(user) = &self.current_user {
                        if user.role == "user" && !user.can_share {
                            egui::Frame::new()
                                .fill(ERROR_CONTAINER)
                                .corner_radius(CornerRadius::same(20))
                                .inner_margin(Margin::same(14))
                                .show(ui, |ui| {
                                    ui.label(
                                        RichText::new("Kod paylaşma yetkin şu an kapalı. Yöneticiye başvur.")
                                            .color(ON_ERROR_CONTAINER),
                                    );
                                });
                            ui.add_space(10.0);
                        }
                    }

                    ui.label(RichText::new("Başlık").strong().color(ON_SURFACE));
                    ui.add(
                        egui::TextEdit::singleline(&mut self.form_title)
                            .hint_text("Kod başlığı")
                            .desired_width(f32::INFINITY),
                    );
                    ui.add_space(10.0);

                    ui.label(RichText::new("Açıklama").strong().color(ON_SURFACE));
                    ui.add(
                        egui::TextEdit::multiline(&mut self.form_desc)
                            .hint_text("Kodun açıklaması (isteğe bağlı)")
                            .desired_width(f32::INFINITY)
                            .desired_rows(3),
                    );
                    ui.add_space(10.0);

                    ui.label(RichText::new("Script Türü").strong().color(ON_SURFACE));
                    ui.horizontal_wrapped(|ui| {
                        let labels = ["BDScript", "BDScript 2", "BDScript Unstable"];
                        for (i, label) in labels.iter().enumerate() {
                            if ui
                                .selectable_label(self.form_script_idx == i, *label)
                                .clicked()
                            {
                                script_clicked = Some(i);
                            }
                        }
                    });
                    ui.add_space(8.0);

                    ui.label(
                        RichText::new(format!("Dosyalar ({})", self.form_files.len()))
                            .size(18.0)
                            .strong()
                            .color(ON_SURFACE),
                    );
                    let file_count = self.form_files.len();
                    for (i, file) in self.form_files.iter_mut().enumerate() {
                        egui::Frame::new()
                            .fill(SURFACE_CONTAINER_LOW)
                            .stroke(Stroke::new(1.0, OUTLINE_VARIANT_50))
                            .corner_radius(CornerRadius::same(16))
                            .inner_margin(Margin::same(10))
                            .show(ui, |ui| {
                                ui.horizontal(|ui| {
                                    ui.add(
                                        egui::TextEdit::singleline(&mut file.filename)
                                            .hint_text("main.bds")
                                            .font(egui::TextStyle::Monospace)
                                            .desired_width(140.0),
                                    );
                                    if file_count > 1
                                        && ui
                                            .button(RichText::new("Sil").color(ERROR_LIGHT))
                                            .clicked()
                                    {
                                        remove_file = Some(i);
                                    }
                                });
                                ui.add(
                                    egui::TextEdit::multiline(&mut file.content)
                                        .hint_text("Kod içeriği...")
                                        .font(egui::TextStyle::Monospace)
                                        .desired_width(f32::INFINITY)
                                        .desired_rows(4),
                                );
                            });
                        ui.add_space(8.0);
                    }
                    if ui
                        .add(
                            egui::Button::new(RichText::new("Dosya Ekle").color(PRIMARY))
                                .fill(SURFACE_CONTAINER_HIGH),
                        )
                        .clicked()
                    {
                        add_file = true;
                    }

                    ui.add_space(14.0);
                    ui.label(
                        RichText::new(format!("Değişkenler ({})", self.form_vars.len()))
                            .size(18.0)
                            .strong()
                            .color(ON_SURFACE),
                    );
                    ui.label(
                        RichText::new("Kodda kullanmadan önce değiştirilmesi gereken değişkenler.")
                            .size(13.0)
                            .color(ON_SURFACE_VARIANT),
                    );
                    for (i, var) in self.form_vars.iter_mut().enumerate() {
                        ui.horizontal(|ui| {
                            ui.add(
                                egui::TextEdit::singleline(&mut var.0)
                                    .hint_text("Coin")
                                    .font(egui::TextStyle::Monospace)
                                    .desired_width(110.0),
                            );
                            ui.add(
                                egui::TextEdit::singleline(&mut var.1)
                                    .hint_text("50")
                                    .font(egui::TextStyle::Monospace)
                                    .desired_width(110.0),
                            );
                            if ui
                                .button(RichText::new("Sil").color(ERROR_LIGHT))
                                .clicked()
                            {
                                remove_var = Some(i);
                            }
                        });
                    }
                    if ui
                        .add(
                            egui::Button::new(RichText::new("Değişken Ekle").color(PRIMARY))
                                .fill(SURFACE_CONTAINER_HIGH),
                        )
                        .clicked()
                    {
                        add_var = true;
                    }

                    if let Some(err) = &self.share_error {
                        ui.add_space(10.0);
                        egui::Frame::new()
                            .fill(ERROR_CONTAINER)
                            .corner_radius(CornerRadius::same(16))
                            .inner_margin(Margin::same(12))
                            .show(ui, |ui| {
                                ui.label(RichText::new(err.clone()).color(ON_ERROR_CONTAINER));
                            });
                    }

                    ui.add_space(16.0);
                    let btn_label = if self.share_loading {
                        "Gönderiliyor..."
                    } else if editing {
                        "Değişiklikleri Kaydet"
                    } else {
                        "Kodu Paylaş"
                    };
                    if ui
                        .add(
                            egui::Button::new(
                                RichText::new(btn_label).strong().color(ON_PRIMARY),
                            )
                            .fill(PRIMARY),
                        )
                        .clicked()
                    {
                        submit = true;
                    }
                    ui.add_space(16.0);
                });
        });

        if let Some(i) = script_clicked {
            self.form_script_idx = i;
        }
        if add_file {
            let n = self.form_files.len() + 1;
            self.form_files.push(ShareFileRow {
                filename: format!("dosya{n}.bds"),
                content: String::new(),
            });
        }
        if add_var {
            self.form_vars.push((String::new(), String::new()));
        }
        if let Some(i) = remove_file {
            if self.form_files.len() > 1 && i < self.form_files.len() {
                self.form_files.remove(i);
            }
        }
        if let Some(i) = remove_var {
            if i < self.form_vars.len() {
                self.form_vars.remove(i);
            }
        }
        if submit {
            self.share_submit(&ctx);
        }
    }

    pub(super) fn profile_ui(&mut self, ui: &mut egui::Ui) {
        let ctx = ui.ctx().clone();
        let mut go_back = false;
        let mut open_slug: Option<String> = None;

        egui::Panel::top("profile_bar").show(ui, |ui| {
            if ui.button(RichText::new("Geri").color(PRIMARY)).clicked() {
                go_back = true;
            }
        });

        egui::CentralPanel::default().show(ui, |ui| {
            egui::ScrollArea::vertical()
                .auto_shrink([false, false])
                .show(ui, |ui| {
                    if self.profile_loading && self.profile.is_none() {
                        ui.vertical_centered(|ui| {
                            ui.spinner();
                            ui.label(RichText::new("Profil yükleniyor...").color(ON_SURFACE_VARIANT));
                        });
                        return;
                    }
                    if let Some(err) = &self.profile_error {
                        egui::Frame::new()
                            .fill(ERROR_CONTAINER)
                            .corner_radius(CornerRadius::same(24))
                            .inner_margin(Margin::same(16))
                            .show(ui, |ui| {
                                ui.label(RichText::new(err.clone()).color(ON_ERROR_CONTAINER));
                            });
                        return;
                    }
                    let Some(profile) = &self.profile else {
                        return;
                    };
                    let display = profile
                        .global_name
                        .clone()
                        .unwrap_or_else(|| profile.username.clone());
                    let joined = profile.created_at.split('T').next().unwrap_or("").to_string();
                    let stats = profile.stats.clone();

                    card_frame().show(ui, |ui| {
                        ui.horizontal(|ui| {
                            initials_avatar(ui, &display, 56.0, PRIMARY_CONTAINER, ON_PRIMARY_CONTAINER);
                            ui.vertical(|ui| {
                                ui.label(RichText::new(&display).size(20.0).strong().color(ON_SURFACE));
                                ui.label(RichText::new(format!("@{}", profile.username)).color(ON_SURFACE_VARIANT));
                                ui.label(RichText::new(format!("{} · {joined}", role_label(&profile.role))).size(13.0).color(ON_SURFACE_VARIANT));
                            });
                        });
                        ui.add_space(8.0);
                        ui.horizontal(|ui| {
                            let cells = [
                                (stats.published_count, "Kodlar"),
                                (stats.total_views, "Görüntülenme"),
                                (stats.total_likes, "Beğeni"),
                            ];
                            for (value, label) in cells {
                                egui::Frame::new()
                                    .fill(SURFACE_CONTAINER)
                                    .corner_radius(CornerRadius::same(16))
                                    .inner_margin(Margin::same(10))
                                    .show(ui, |ui| {
                                        ui.label(RichText::new(value.to_string()).strong().color(PRIMARY));
                                        ui.label(RichText::new(label).size(11.0).color(ON_SURFACE_VARIANT));
                                    });
                            }
                        });
                    });
                    ui.add_space(12.0);
                    ui.label(RichText::new("Kodları").size(18.0).strong().color(ON_SURFACE));
                    if profile.posts.is_empty() {
                        ui.label(RichText::new("Henüz yayında kodu yok.").color(ON_SURFACE_VARIANT));
                    }
                    for post in &profile.posts {
                        let resp = card_frame().show(ui, |ui| {
                            ui.label(RichText::new(&post.title).size(16.0).strong().color(ON_SURFACE));
                            ui.label(
                                RichText::new(format!(
                                    "{} · {} görüntülenme · {} beğeni",
                                    script_label(&post.script_type),
                                    post.views,
                                    post.like_count
                                ))
                                .size(13.0)
                                .color(ON_SURFACE_VARIANT),
                            );
                        });
                        if resp.response.clicked() {
                            open_slug = Some(post.slug.clone());
                        }
                        ui.add_space(10.0);
                    }
                });
        });

        if go_back {
            self.screen = Screen::Home;
        }
        if let Some(slug) = open_slug {
            self.open_detail(slug, &ctx);
        }
    }

    pub(super) fn admin_ui(&mut self, ui: &mut egui::Ui) {
        let ctx = ui.ctx().clone();
        if self.is_manager() {
            if self.admin_users.is_none()
                && self.admin_users_rx.is_none()
                && !self.admin_users_loading
                && self.admin_error.is_none()
            {
                self.fetch_admin_users(&ctx);
            }
            if self.admin_posts.is_none()
                && self.admin_posts_rx.is_none()
                && !self.admin_posts_loading
                && self.admin_error.is_none()
            {
                self.fetch_admin_posts(&ctx);
            }
        }

        let mut patch_user: Option<(String, Value)> = None;
        let mut patch_post: Option<(String, Value)> = None;
        let mut delete_post: Option<String> = None;
        let mut set_confirm_admin: Option<String> = None;
        let mut clear_confirm_admin = false;
        let mut retry_admin = false;

        egui::Panel::top("admin_bar").show(ui, |ui| {
            ui.label(RichText::new("Yönetim Paneli").size(20.0).strong().color(ON_SURFACE));
            ui.horizontal(|ui| {
                if ui.selectable_label(self.admin_tab_users, "Kullanıcılar").clicked() {
                    self.admin_tab_users = true;
                }
                if ui.selectable_label(!self.admin_tab_users, "Kodlar").clicked() {
                    self.admin_tab_users = false;
                }
            });
        });

        egui::CentralPanel::default().show(ui, |ui| {
            egui::ScrollArea::vertical()
                .auto_shrink([false, false])
                .show(ui, |ui| {
                    if self.current_user.is_none() {
                        ui.vertical_centered(|ui| {
                            ui.spinner();
                            ui.label(RichText::new("Hesap yükleniyor...").color(ON_SURFACE_VARIANT));
                        });
                        return;
                    }
                    if !self.is_manager() {
                        card_frame().show(ui, |ui| {
                            ui.label(RichText::new("Bu panele erişim yetkin yok.").strong().color(ON_SURFACE));
                        });
                        return;
                    }
                    if let Some(err) = &self.admin_error {
                        egui::Frame::new()
                            .fill(ERROR_CONTAINER)
                            .corner_radius(CornerRadius::same(20))
                            .inner_margin(Margin::same(14))
                            .show(ui, |ui| {
                                ui.label(RichText::new(err.clone()).color(ON_ERROR_CONTAINER));
                                if ui.button(RichText::new("Tekrar dene").strong()).clicked() {
                                    retry_admin = true;
                                }
                            });
                        ui.add_space(10.0);
                    }

                    let me_is_admin = self.current_user.as_ref().map(|u| u.role.as_str()) == Some("admin");

                    if self.admin_tab_users {
                        if self.admin_users_loading && self.admin_users.is_none() {
                            ui.vertical_centered(|ui| { ui.spinner(); });
                            return;
                        }
                        if !me_is_admin {
                            ui.label(RichText::new("Rol ve paylaşım yetkilerini sadece yöneticiler değiştirebilir.").size(13.0).color(ON_SURFACE_VARIANT));
                            ui.add_space(8.0);
                        }
                        let Some(users) = &self.admin_users else {
                            return;
                        };
                        for user in users {
                            let display = user.global_name.clone().unwrap_or_else(|| user.username.clone());
                            let uid = user.id.clone();
                            card_frame().show(ui, |ui| {
                                ui.horizontal(|ui| {
                                    initials_avatar(ui, &display, 40.0, PRIMARY_CONTAINER, ON_PRIMARY_CONTAINER);
                                    ui.vertical(|ui| {
                                        ui.label(RichText::new(&display).strong().color(ON_SURFACE));
                                        ui.label(RichText::new(format!("@{}", user.username)).size(13.0).color(ON_SURFACE_VARIANT));
                                    });
                                });
                                ui.label(
                                    RichText::new(format!(
                                        "{} · {} kod · Kod paylaşımı: {}",
                                        role_label(&user.role),
                                        user.post_count,
                                        if user.can_share || user.role != "user" { "Açık" } else { "Kapalı" }
                                    ))
                                    .size(13.0)
                                    .color(ON_SURFACE_VARIANT),
                                );
                                if me_is_admin {
                                    ui.horizontal(|ui| {
                                        let roles = [("user", "Üye"), ("moderator", "Moderatör"), ("admin", "Yönetici")];
                                        for (value, label) in roles {
                                            if ui
                                                .selectable_label(user.role == value, label)
                                                .clicked()
                                            {
                                                patch_user = Some((
                                                    uid.clone(),
                                                    serde_json::json!({ "role": value }),
                                                ));
                                            }
                                        }
                                    });
                                    if ui
                                        .button(RichText::new(if user.can_share {
                                            "Kod Paylaşımını Kapat"
                                        } else {
                                            "Kod Paylaşımını Aç"
                                        }).color(PRIMARY))
                                        .clicked()
                                    {
                                        patch_user = Some((
                                            uid.clone(),
                                            serde_json::json!({ "canShare": !user.can_share }),
                                        ));
                                    }
                                }
                            });
                            ui.add_space(10.0);
                        }
                    } else {
                        if self.admin_posts_loading && self.admin_posts.is_none() {
                            ui.vertical_centered(|ui| { ui.spinner(); });
                            return;
                        }
                        let Some(posts) = &self.admin_posts else {
                            return;
                        };
                        for post in posts {
                            let pid = post.id.clone();
                            card_frame().show(ui, |ui| {
                                ui.horizontal(|ui| {
                                    egui::Frame::new()
                                        .fill(if post.status == "hidden" { ERROR_CONTAINER } else { PRIMARY_CONTAINER })
                                        .corner_radius(CornerRadius::same(255))
                                        .inner_margin(Margin::same(4))
                                        .show(ui, |ui| {
                                            ui.label(
                                                RichText::new(if post.status == "hidden" { "Gizli" } else { "Yayında" })
                                                    .size(11.0)
                                                    .strong()
                                                    .color(if post.status == "hidden" { ON_ERROR_CONTAINER } else { ON_PRIMARY_CONTAINER }),
                                            );
                                        });
                                    ui.label(RichText::new(format!("@{}", post.author.username)).size(13.0).color(ON_SURFACE_VARIANT));
                                });
                                ui.label(RichText::new(&post.title).size(16.0).strong().color(ON_SURFACE));
                                ui.label(
                                    RichText::new(format!(
                                        "{} · {} görüntülenme · {} beğeni",
                                        script_label(&post.script_type),
                                        post.views,
                                        post.like_count
                                    ))
                                    .size(13.0)
                                    .color(ON_SURFACE_VARIANT),
                                );
                                ui.horizontal(|ui| {
                                    let next_status = if post.status == "hidden" { "published" } else { "hidden" };
                                    let btn = if post.status == "hidden" { "Yayınla" } else { "Gizle" };
                                    if ui.button(RichText::new(btn).color(PRIMARY)).clicked() {
                                        patch_post = Some((
                                            pid.clone(),
                                            serde_json::json!({ "status": next_status }),
                                        ));
                                    }
                                    if ui.button(RichText::new("Sil").color(ERROR_LIGHT)).clicked() {
                                        set_confirm_admin = Some(pid.clone());
                                    }
                                });
                                if self.confirm_delete_admin_post.as_deref() == Some(pid.as_str()) {
                                    ui.horizontal(|ui| {
                                        ui.label(RichText::new("Bu kod kalıcı silinsin mi?").size(13.0).color(ON_ERROR_CONTAINER));
                                        if ui.button(RichText::new("Vazgeç").color(PRIMARY)).clicked() {
                                            clear_confirm_admin = true;
                                        }
                                        if ui.button(RichText::new("Evet, Sil").color(ERROR_LIGHT)).clicked() {
                                            delete_post = Some(pid.clone());
                                        }
                                    });
                                }
                            });
                            ui.add_space(10.0);
                        }
                    }
                });
        });

        if retry_admin {
            self.admin_error = None;
        }
        if let Some((id, body)) = patch_user {
            self.admin_patch_user(&ctx, id, body);
        }
        if let Some((id, body)) = patch_post {
            self.admin_patch_post(&ctx, id, body);
        }
        if let Some(id) = set_confirm_admin {
            self.confirm_delete_admin_post = Some(id);
        }
        if clear_confirm_admin {
            self.confirm_delete_admin_post = None;
        }
        if let Some(id) = delete_post {
            self.confirm_delete_admin_post = None;
            self.admin_delete_post(&ctx, id);
        }
    }
}

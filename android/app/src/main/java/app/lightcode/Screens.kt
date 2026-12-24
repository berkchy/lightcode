package app.lightcode

import androidx.activity.compose.BackHandler
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TextFieldColors
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.OffsetMapping
import androidx.compose.ui.text.input.TransformedText
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.launch
import org.json.JSONObject

@Composable
private fun codeFieldColors(): TextFieldColors = OutlinedTextFieldDefaults.colors(
    focusedContainerColor = MaterialTheme.colorScheme.surfaceContainerLowest,
    unfocusedContainerColor = MaterialTheme.colorScheme.surfaceContainerLowest,
    focusedBorderColor = MaterialTheme.colorScheme.primary,
    unfocusedBorderColor = MaterialTheme.colorScheme.outlineVariant
)

@Composable
fun LoginScreen(
    api: ApiClient,
    authError: String?,
    onBack: () -> Unit,
    onSuccess: (String, MeUser) -> Unit,
    onDiscordLogin: () -> Unit
) {
    BackHandler { onBack() }
    var code by remember { mutableStateOf("") }
    var error by remember { mutableStateOf<String?>(null) }
    var loading by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Row {
            IconButton(onClick = onBack) {
                Icon(Icons.Filled.ArrowBack, contentDescription = "Geri")
            }
        }

        Column(
            modifier = Modifier.fillMaxWidth(),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Surface(color = MaterialTheme.colorScheme.primaryContainer, shape = CircleShape) {
                Icon(
                    Icons.Filled.Favorite,
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.onPrimaryContainer,
                    modifier = Modifier.size(72.dp).padding(18.dp)
                )
            }
            Spacer(modifier = Modifier.height(14.dp))
            Text("Giriş Yap", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold, textAlign = TextAlign.Center)
            Text("Lightcode hesabınla devam et", color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center)
        }

        if (authError != null) {
            ErrorCard(authError)
        }

        Button(
            onClick = onDiscordLogin,
            modifier = Modifier.fillMaxWidth().height(52.dp),
            shape = RoundedCornerShape(50),
            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF5865F2), contentColor = Color.White)
        ) {
            Icon(
                painter = androidx.compose.ui.res.painterResource(R.drawable.ic_discord),
                contentDescription = null,
                tint = Color.White,
                modifier = Modifier.size(22.dp)
            )
            Spacer(modifier = Modifier.width(10.dp))
            Text("Discord ile Giriş Yap", fontWeight = FontWeight.SemiBold)
        }

        Row(verticalAlignment = Alignment.CenterVertically) {
            HorizontalDivider(modifier = Modifier.weight(1f), color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
            Text(
                "veya kod ile giriş yap",
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.padding(horizontal = 12.dp)
            )
            HorizontalDivider(modifier = Modifier.weight(1f), color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
        }

        SectionCard {
            Text("Nasıl giriş yapılır?", fontWeight = FontWeight.SemiBold)
            Spacer(modifier = Modifier.height(6.dp))
            Text("1. Discord ile Giriş Yap butonuyla tarayıcıdan giriş yap, uygulama otomatik açılır.", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(modifier = Modifier.height(4.dp))
            Text("2. Açılmazsa webde Hesabım sayfasından Mobil Uygulama Girişi kodunu üretip aşağıya yaz.", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }

        OutlinedTextField(
            value = code,
            onValueChange = { code = it },
            modifier = Modifier.fillMaxWidth(),
            placeholder = { Text("1234 5678") },
            label = { Text("8 haneli giriş kodu") },
            singleLine = true,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
            shape = RoundedCornerShape(24.dp),
            colors = codeFieldColors()
        )

        if (error != null) {
            ErrorCard(error!!)
        }

        Button(
            onClick = {
                if (loading) return@Button
                val clean = code.replace(" ", "")
                if (clean.length != 8) {
                    error = "Kod 8 haneli olmalı."
                    return@Button
                }
                loading = true
                error = null
                scope.launch {
                    try {
                        val (tok, user) = api.loginWithCode(clean)
                        onSuccess(tok, user)
                    } catch (e: Exception) {
                        error = e.message ?: "Giriş yapılamadı"
                    }
                    loading = false
                }
            },
            enabled = !loading,
            modifier = Modifier.fillMaxWidth().height(52.dp),
            shape = RoundedCornerShape(50)
        ) {
            Text(if (loading) "Giriş Yapılıyor..." else "Kod ile Giriş Yap", fontWeight = FontWeight.SemiBold)
        }
        Spacer(modifier = Modifier.height(12.dp))
    }
}

@Composable
fun AccountScreen(
    token: String?,
    me: MeUser?,
    stats: MeStats?,
    error: String?,
    onRetry: () -> Unit,
    onLogin: () -> Unit,
    onMyPosts: () -> Unit,
    onShare: () -> Unit,
    onAdmin: () -> Unit,
    onOwnProfile: () -> Unit,
    onLogout: () -> Unit,
    onDeleteAccount: () -> Unit
) {
    var confirmDelete by remember { mutableStateOf(false) }
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Text("Hesabım", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        Text("Discord hesabınla bağlantılı profil bilgilerin.", color = MaterialTheme.colorScheme.onSurfaceVariant)

        if (token == null) {
            SectionCard {
                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                    Surface(color = MaterialTheme.colorScheme.primaryContainer, shape = CircleShape) {
                        Icon(Icons.Filled.Person, contentDescription = null, tint = MaterialTheme.colorScheme.onPrimaryContainer, modifier = Modifier.size(56.dp).padding(14.dp))
                    }
                    Spacer(modifier = Modifier.height(12.dp))
                    Text("Giriş yapmalısın", fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.titleMedium)
                    Spacer(modifier = Modifier.height(4.dp))
                    Text("Kod paylaşmak, beğenmek ve yorum yapmak için hesabınla giriş yap.", color = MaterialTheme.colorScheme.onSurfaceVariant, textAlign = TextAlign.Center)
                    Spacer(modifier = Modifier.height(12.dp))
                    Button(onClick = onLogin, shape = RoundedCornerShape(50)) {
                        Text("Giriş Yap", fontWeight = FontWeight.SemiBold)
                    }
                }
            }
            return@Column
        }

        if (me == null) {
            if (error != null) {
                ErrorCard(error, onRetry)
            } else {
                LoadingBlock("Hesap yükleniyor...")
            }
            return@Column
        }

        SectionCard {
            Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                RemoteAvatar(me.avatarUrl, me.displayName, 80.dp)
                Spacer(modifier = Modifier.height(10.dp))
                Text(me.displayName, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                Text("@${me.username}", color = MaterialTheme.colorScheme.onSurfaceVariant)
                Spacer(modifier = Modifier.height(8.dp))
                Surface(color = MaterialTheme.colorScheme.primaryContainer, shape = RoundedCornerShape(50)) {
                    Text(roleLabel(me.role), style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onPrimaryContainer, modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp))
                }
                Spacer(modifier = Modifier.height(12.dp))
                OutlinedButton(onClick = onOwnProfile, shape = RoundedCornerShape(50)) {
                    Text("Herkese Açık Profilim", fontWeight = FontWeight.SemiBold)
                }
            }
        }

        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            StatCard((stats?.postCount ?: 0).toString(), "Kodlarım", Modifier.weight(1f))
            StatCard((stats?.publishedCount ?: 0).toString(), "Yayında", Modifier.weight(1f))
        }
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            StatCard((stats?.totalViews ?: 0).toString(), "Görüntülenme", Modifier.weight(1f))
            StatCard((stats?.totalLikes ?: 0).toString(), "Beğeni", Modifier.weight(1f))
        }

        SectionCard(contentPadding = PaddingValues(horizontal = 20.dp, vertical = 6.dp)) {
            val rows = listOf(
                "Kullanıcı adı" to me.username,
                "Görünen ad" to (me.globalName ?: "-"),
                "Kod paylaşma" to if (me.canShare || me.role != "user") "Açık" else "Kapalı",
                "Katılma tarihi" to datePart(me.createdAt)
            )
            rows.forEachIndexed { i, (label, value) ->
                Row(modifier = Modifier.padding(vertical = 12.dp)) {
                    Text(label, color = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.weight(1f))
                    Text(value, fontWeight = FontWeight.SemiBold)
                }
                if (i < rows.lastIndex) {
                    HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.4f))
                }
            }
        }

        val canShare = me.canShare || me.role != "user"
        if (!canShare) {
            ErrorCard("Kod paylaşma yetkin şu an kapalı. Yöneticiye başvur.")
        } else {
            Button(
                onClick = onShare,
                modifier = Modifier.fillMaxWidth().height(52.dp),
                shape = RoundedCornerShape(50)
            ) {
                Text("Kod Paylaş", fontWeight = FontWeight.SemiBold)
            }
        }
        FilledTonalButton(
            onClick = onMyPosts,
            modifier = Modifier.fillMaxWidth().height(52.dp),
            shape = RoundedCornerShape(50)
        ) {
            Text("Kodlarım", fontWeight = FontWeight.SemiBold)
        }
        if (me.role != "user") {
            FilledTonalButton(
                onClick = onAdmin,
                modifier = Modifier.fillMaxWidth().height(52.dp),
                shape = RoundedCornerShape(50)
            ) {
                Text("Yönetim Paneli", fontWeight = FontWeight.SemiBold)
            }
        }

        SectionCard {
            Text("Mobil Giriş", fontWeight = FontWeight.SemiBold)
            Spacer(modifier = Modifier.height(4.dp))
            Text("Bu cihazda giriş yaptın; oturumun saklanır. Başka bir cihaza giriş için webde Hesabım sayfasından yeni kod üretebilirsin.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }

        OutlinedButton(onClick = onLogout, shape = RoundedCornerShape(50), modifier = Modifier.fillMaxWidth()) {
            Text("Çıkış Yap", fontWeight = FontWeight.SemiBold)
        }

        SectionCard {
            Text("Tehlikeli Bölge", fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.error)
            Spacer(modifier = Modifier.height(4.dp))
            Text("Hesabını silersen paylaştığın tüm kodlar da kalıcı olarak silinir.", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Spacer(modifier = Modifier.height(10.dp))
            if (!confirmDelete) {
                OutlinedButton(
                    onClick = { confirmDelete = true },
                    shape = RoundedCornerShape(50),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = MaterialTheme.colorScheme.error)
                ) {
                    Text("Hesabı Sil", fontWeight = FontWeight.SemiBold)
                }
            } else {
                Text("Emin misin? Bu işlem geri alınamaz.", color = MaterialTheme.colorScheme.onErrorContainer, fontWeight = FontWeight.SemiBold)
                Spacer(modifier = Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    TextButton(onClick = { confirmDelete = false }) { Text("Vazgeç") }
                    Button(
                        onClick = onDeleteAccount,
                        colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error, contentColor = MaterialTheme.colorScheme.onError),
                        shape = RoundedCornerShape(50)
                    ) {
                        Text("Evet, Hesabı Sil", fontWeight = FontWeight.SemiBold)
                    }
                }
            }
        }
    }
}

@Composable
fun MyPostsScreen(
    api: ApiClient,
    token: String?,
    canShare: Boolean,
    onBack: () -> Unit,
    onOpen: (String) -> Unit,
    onEdit: (PostDetail) -> Unit,
    onCreateNew: () -> Unit,
    onLogin: () -> Unit
) {
    BackHandler { onBack() }
    var posts by remember { mutableStateOf<List<PostSummary>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    var refreshKey by remember { mutableIntStateOf(0) }
    var confirmId by remember { mutableStateOf<String?>(null) }
    var editBusy by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()

    LaunchedEffect(token, refreshKey) {
        if (token == null) {
            loading = false
            return@LaunchedEffect
        }
        loading = true
        error = null
        try {
            posts = api.getMyPosts()
        } catch (e: Exception) {
            error = e.message ?: "Bağlantı hatası"
        }
        loading = false
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("Kodlarım", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
            IconButton(onClick = { refreshKey++ }) {
                Icon(Icons.Filled.Refresh, contentDescription = "Yenile")
            }
        }

        if (token == null) {
            SectionCard {
                Text("Giriş yapmalısın", fontWeight = FontWeight.SemiBold)
                Spacer(modifier = Modifier.height(8.dp))
                Button(onClick = onLogin, shape = RoundedCornerShape(50)) {
                    Text("Giriş Yap", fontWeight = FontWeight.SemiBold)
                }
            }
            return@Column
        }

        if (error != null && posts.isEmpty()) {
            ErrorCard(error!!) { refreshKey++ }
            return@Column
        }
        if (error != null) {
            ErrorCard(error!!)
        }

        if (loading && posts.isEmpty()) {
            LoadingBlock("Kodların yükleniyor...")
            return@Column
        }

        if (posts.isEmpty()) {
            SectionCard {
                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                    Text("Henüz kod paylaşmadın", fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.titleMedium)
                    Spacer(modifier = Modifier.height(4.dp))
                    Text("Paylaştığın kodlar burada listelenecek.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                    if (canShare) {
                        Spacer(modifier = Modifier.height(12.dp))
                        Button(onClick = onCreateNew, shape = RoundedCornerShape(50)) {
                            Text("Kod Paylaş", fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }
            return@Column
        }

        posts.forEach { post ->
            SectionCard {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    ScriptBadge(post.scriptType)
                    Surface(
                        color = if (post.status == "hidden") MaterialTheme.colorScheme.errorContainer else MaterialTheme.colorScheme.primaryContainer,
                        shape = RoundedCornerShape(50)
                    ) {
                        Text(
                            if (post.status == "hidden") "Gizli" else "Yayında",
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.SemiBold,
                            color = if (post.status == "hidden") MaterialTheme.colorScheme.onErrorContainer else MaterialTheme.colorScheme.onPrimaryContainer,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 3.dp)
                        )
                    }
                    Spacer(modifier = Modifier.weight(1f))
                    Text(datePart(post.createdAt), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                Spacer(modifier = Modifier.height(8.dp))
                Text(post.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                Text("${post.views} görüntülenme · ${post.likeCount} beğeni · ${post.fileCount} dosya", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Spacer(modifier = Modifier.height(8.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    TextButton(onClick = { onOpen(post.slug) }) {
                        Text("Aç", color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.SemiBold)
                    }
                    TextButton(
                        onClick = {
                            if (!editBusy) {
                                scope.launch {
                                    editBusy = true
                                    try {
                                        onEdit(api.getDetail(post.slug))
                                    } catch (e: Exception) {
                                        error = e.message
                                    }
                                    editBusy = false
                                }
                            }
                        },
                        enabled = !editBusy
                    ) {
                        Text("Düzenle", color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.SemiBold)
                    }
                    if (editBusy) {
                        CircularProgressIndicator(modifier = Modifier.size(18.dp))
                    }
                    Spacer(modifier = Modifier.weight(1f))
                    TextButton(onClick = { confirmId = post.id }) {
                        Text("Sil", color = MaterialTheme.colorScheme.error)
                    }
                }
                if (confirmId == post.id) {
                    Surface(color = MaterialTheme.colorScheme.errorContainer.copy(alpha = 0.6f), shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth()) {
                        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)) {
                            Text("Bu kod kalıcı silinsin mi?", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onErrorContainer, modifier = Modifier.weight(1f))
                            TextButton(onClick = { confirmId = null }) { Text("Vazgeç") }
                            Button(
                                onClick = {
                                    scope.launch {
                                        try {
                                            api.deletePost(post.id)
                                            confirmId = null
                                            refreshKey++
                                        } catch (e: Exception) {
                                            error = e.message
                                        }
                                    }
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error, contentColor = MaterialTheme.colorScheme.onError),
                                shape = RoundedCornerShape(50)
                            ) { Text("Evet, Sil", fontWeight = FontWeight.SemiBold) }
                        }
                    }
                }
            }
        }
    }
}

private data class ShareFileUi(val filename: String, val content: String)

@Composable
fun ShareScreen(
    api: ApiClient,
    token: String?,
    initial: PostDetail?,
    canShare: Boolean,
    onDone: (String) -> Unit,
    onBack: () -> Unit
) {
    BackHandler { onBack() }
    val editingId = initial?.id
    var title by remember(initial?.id) { mutableStateOf(initial?.title ?: "") }
    var desc by remember(initial?.id) { mutableStateOf(initial?.description ?: "") }
    var scriptIdx by remember(initial?.id) {
        mutableIntStateOf(
            when (initial?.scriptType) {
                "bdscript2" -> 1
                "bdscript-unstable" -> 2
                else -> 0
            }
        )
    }
    val files = remember(initial?.id) {
        mutableStateListOf<ShareFileUi>().apply {
            if (initial != null) {
                initial.files.forEach { add(ShareFileUi(it.filename, it.content)) }
                if (isEmpty()) add(ShareFileUi("main.bds", ""))
            } else {
                add(ShareFileUi("main.bds", ""))
            }
        }
    }
    val vars = remember(initial?.id) {
        mutableStateListOf<Pair<String, String>>().apply {
            initial?.variables?.forEach { add(it.variable to it.value) }
        }
    }
    var error by remember(initial?.id) { mutableStateOf<String?>(null) }
    var loading by remember(initial?.id) { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    val scriptValues = listOf("bdscript", "bdscript2", "bdscript-unstable")
    val scriptLabels = listOf("BDScript", "BDScript 2", "BDScript Unstable")

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) {
                Icon(Icons.Filled.ArrowBack, contentDescription = "Geri")
            }
            Text(if (editingId != null) "Kodu Düzenle" else "Kod Paylaş", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
        }

        if (!canShare && editingId == null) {
            ErrorCard("Kod paylaşma yetkin şu an kapalı. Yöneticiye başvur.")
        }
        if (error != null) {
            ErrorCard(error!!)
        }

        Text("Başlık", fontWeight = FontWeight.SemiBold)
        OutlinedTextField(
            value = title,
            onValueChange = { title = it },
            placeholder = { Text("Örn: Blackjack oyunu") },
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(16.dp),
            colors = codeFieldColors()
        )

        Text("Açıklama", fontWeight = FontWeight.SemiBold)
        OutlinedTextField(
            value = desc,
            onValueChange = { desc = it },
            placeholder = { Text("Bu kod ne yapıyor, nasıl kurulur?") },
            modifier = Modifier.fillMaxWidth(),
            minLines = 3,
            shape = RoundedCornerShape(16.dp),
            colors = codeFieldColors()
        )

        Text("Script Türü", fontWeight = FontWeight.SemiBold)
        Row(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier.horizontalScroll(rememberScrollState())
        ) {
            scriptLabels.forEachIndexed { i, label ->
                M3Chip(label, scriptIdx == i, { scriptIdx = i })
            }
        }

        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("Dosyalar (${files.size})", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
            FilledTonalButton(onClick = { files.add(ShareFileUi("dosya${files.size + 1}.bds", "")) }) {
                Text("Dosya Ekle", fontWeight = FontWeight.SemiBold)
            }
        }
        files.forEachIndexed { i, file ->
            SectionCard(contentPadding = PaddingValues(14.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(
                        value = file.filename,
                        onValueChange = { files[i] = file.copy(filename = it) },
                        placeholder = { Text("main.bds") },
                        singleLine = true,
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(12.dp),
                        textStyle = MaterialTheme.typography.bodyMedium.copy(fontFamily = FontFamily.Monospace),
                        colors = codeFieldColors()
                    )
                    if (files.size > 1) {
                        IconButton(onClick = { files.removeAt(i) }) {
                            Icon(Icons.Filled.Delete, contentDescription = "Dosyayı sil", tint = MaterialTheme.colorScheme.error)
                        }
                    }
                }
                Spacer(modifier = Modifier.height(8.dp))
                OutlinedTextField(
                    value = file.content,
                    onValueChange = { files[i] = file.copy(content = it) },
                    visualTransformation = VisualTransformation { text ->
                        TransformedText(buildHighlightedBds(text.text), OffsetMapping.Identity)
                    },
                    placeholder = { Text("Kod içeriği...") },
                    modifier = Modifier.fillMaxWidth(),
                    minLines = 4,
                    shape = RoundedCornerShape(12.dp),
                    textStyle = MaterialTheme.typography.bodyMedium.copy(fontFamily = FontFamily.Monospace),
                    colors = codeFieldColors()
                )
            }
        }

        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("Değişkenler (${vars.size})", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
            FilledTonalButton(onClick = { vars.add("" to "") }) {
                Text("Değişken Ekle", fontWeight = FontWeight.SemiBold)
            }
        }
        Text("Bu kodda kullanmadan önce değiştirmen gereken değişkenler.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)

        vars.forEachIndexed { i, (name, value) ->
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(
                    value = name,
                    onValueChange = { vars[i] = it to value },
                    placeholder = { Text("Coin") },
                    singleLine = true,
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(12.dp),
                    textStyle = MaterialTheme.typography.bodyMedium.copy(fontFamily = FontFamily.Monospace),
                    colors = codeFieldColors()
                )
                OutlinedTextField(
                    value = value,
                    onValueChange = { vars[i] = name to it },
                    placeholder = { Text("50") },
                    singleLine = true,
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(12.dp),
                    textStyle = MaterialTheme.typography.bodyMedium.copy(fontFamily = FontFamily.Monospace),
                    colors = codeFieldColors()
                )
                IconButton(onClick = { vars.removeAt(i) }) {
                    Icon(Icons.Filled.Delete, contentDescription = "Değişken sil", tint = MaterialTheme.colorScheme.error)
                }
            }
        }

        Spacer(modifier = Modifier.height(4.dp))
        Button(
            onClick = {
                if (loading) return@Button
                loading = true
                error = null
                scope.launch {
                    try {
                        val payload = buildPostPayload(
                            title = title,
                            description = desc,
                            scriptType = scriptValues[scriptIdx],
                            files = files.map { it.filename to it.content },
                            variables = vars.toList()
                        )
                        val (_, slug) = if (editingId != null) {
                            api.updatePost(editingId, payload)
                        } else {
                            api.createPost(payload)
                        }
                        onDone(slug)
                    } catch (e: Exception) {
                        error = e.message ?: "Gönderilemedi"
                    }
                    loading = false
                }
            },
            enabled = !loading,
            modifier = Modifier.fillMaxWidth().height(52.dp),
            shape = RoundedCornerShape(50)
        ) {
            Text(
                if (loading) "Gönderiliyor..." else if (editingId != null) "Değişiklikleri Kaydet" else "Kodu Paylaş",
                fontWeight = FontWeight.SemiBold
            )
        }
        Spacer(modifier = Modifier.height(12.dp))
    }
}

@Composable
fun ProfileScreen(
    username: String,
    api: ApiClient,
    token: String?,
    onBack: () -> Unit,
    onOpenPost: (String) -> Unit
) {
    BackHandler { onBack() }
    var profile by remember(username) { mutableStateOf<ProfileData?>(null) }
    var loading by remember(username) { mutableStateOf(true) }
    var error by remember(username) { mutableStateOf<String?>(null) }
    var refreshKey by remember(username) { mutableIntStateOf(0) }

    LaunchedEffect(username, token, refreshKey) {
        loading = true
        error = null
        try {
            profile = api.getProfile(username)
        } catch (e: Exception) {
            error = e.message ?: "Bağlantı hatası"
        }
        loading = false
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) {
                Icon(Icons.Filled.ArrowBack, contentDescription = "Geri")
            }
            Text("Profil", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
        }

        when {
            loading && profile == null -> LoadingBlock("Profil yükleniyor...")
            error != null && profile == null -> ErrorCard(error!!) { refreshKey++ }
            else -> profile?.let { p ->
                SectionCard {
                    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                        RemoteAvatar(p.avatarUrl, p.displayName, 80.dp)
                        Spacer(modifier = Modifier.height(10.dp))
                        Text(p.displayName, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                        Text("@${p.username}", color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Spacer(modifier = Modifier.height(8.dp))
                        Surface(color = MaterialTheme.colorScheme.primaryContainer, shape = RoundedCornerShape(50)) {
                            Text(roleLabel(p.role), style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onPrimaryContainer, modifier = Modifier.padding(horizontal = 12.dp, vertical = 4.dp))
                        }
                        Spacer(modifier = Modifier.height(6.dp))
                        Text("Katıldı: ${datePart(p.createdAt)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    StatCard(p.publishedCount.toString(), "Kodlar", Modifier.weight(1f))
                    StatCard(p.totalViews.toString(), "Görüntülenme", Modifier.weight(1f))
                    StatCard(p.totalLikes.toString(), "Beğeni", Modifier.weight(1f))
                }

                Text("Kodları", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                if (p.posts.isEmpty()) {
                    Text("Henüz yayında kodu yok.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                p.posts.forEach { post ->
                    PostCard(post) { onOpenPost(post.slug) }
                }
            }
        }
    }
}

@Composable
fun AdminScreen(
    api: ApiClient,
    token: String?,
    isAdmin: Boolean,
    onBack: () -> Unit
) {
    BackHandler { onBack() }
    var tabUsers by remember { mutableStateOf(true) }
    var users by remember { mutableStateOf<List<AdminUser>>(emptyList()) }
    var posts by remember { mutableStateOf<List<PostSummary>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    var refreshKey by remember { mutableIntStateOf(0) }
    var confirmDeletePost by remember { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()

    LaunchedEffect(token, tabUsers, refreshKey) {
        if (token == null) {
            loading = false
            return@LaunchedEffect
        }
        loading = true
        error = null
        try {
            if (tabUsers) {
                users = api.getAdminUsers()
            } else {
                posts = api.getAdminPosts()
            }
        } catch (e: Exception) {
            error = e.message ?: "Bağlantı hatası"
        }
        loading = false
    }

    fun patchUser(id: String, body: JSONObject) {
        scope.launch {
            try {
                api.patchAdminUser(id, body)
                refreshKey++
            } catch (e: Exception) {
                error = e.message
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) {
                Icon(Icons.Filled.ArrowBack, contentDescription = "Geri")
            }
            Text("Yönetim Paneli", style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        }

        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            M3Chip("Kullanıcılar", tabUsers, { tabUsers = true })
            M3Chip("Kodlar", !tabUsers, { tabUsers = false })
        }

        if (error != null) {
            ErrorCard(error!!) { refreshKey++ }
        }

        when {
            loading -> LoadingBlock("Yükleniyor...")
            tabUsers -> {
                if (!isAdmin) {
                    Text("Rol ve paylaşım yetkilerini sadece yöneticiler değiştirebilir.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                users.forEach { user ->
                    SectionCard {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            RemoteAvatar(user.avatarUrl, user.displayName, 40.dp)
                            Spacer(modifier = Modifier.width(12.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(user.displayName, fontWeight = FontWeight.SemiBold)
                                Text("@${user.username}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            }
                        }
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            "${roleLabel(user.role)} · ${user.postCount} kod · ${datePart(user.createdAt)} · Paylaşım: ${if (user.canShare || user.role != "user") "Açık" else "Kapalı"}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        if (isAdmin) {
                            Spacer(modifier = Modifier.height(10.dp))
                            Row(
                                horizontalArrangement = Arrangement.spacedBy(8.dp),
                                modifier = Modifier.horizontalScroll(rememberScrollState())
                            ) {
                                listOf("user" to "Üye", "moderator" to "Moderatör", "admin" to "Yönetici").forEach { (value, label) ->
                                    M3Chip(label, user.role == value, {
                                        patchUser(user.id, JSONObject().put("role", value))
                                    })
                                }
                            }
                            Spacer(modifier = Modifier.height(8.dp))
                            FilledTonalButton(
                                onClick = {
                                    patchUser(user.id, JSONObject().put("canShare", !user.canShare))
                                },
                                shape = RoundedCornerShape(50)
                            ) {
                                Text(if (user.canShare) "Kod Paylaşımını Kapat" else "Kod Paylaşımını Aç")
                            }
                        }
                    }
                }
                if (users.isEmpty() && !loading) {
                    Text("Kullanıcı bulunamadı.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            else -> {
                posts.forEach { post ->
                    SectionCard {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Surface(
                                color = if (post.status == "hidden") MaterialTheme.colorScheme.errorContainer else MaterialTheme.colorScheme.primaryContainer,
                                shape = RoundedCornerShape(50)
                            ) {
                                Text(
                                    if (post.status == "hidden") "Gizli" else "Yayında",
                                    style = MaterialTheme.typography.labelSmall,
                                    fontWeight = FontWeight.SemiBold,
                                    color = if (post.status == "hidden") MaterialTheme.colorScheme.onErrorContainer else MaterialTheme.colorScheme.onPrimaryContainer,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 3.dp)
                                )
                            }
                            Text("@${post.author.username}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Spacer(modifier = Modifier.weight(1f))
                            Text(datePart(post.createdAt), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(post.title, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                        Text("${scriptLabel(post.scriptType)} · ${post.views} görüntülenme · ${post.likeCount} beğeni", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Spacer(modifier = Modifier.height(8.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                            FilledTonalButton(
                                onClick = {
                                    scope.launch {
                                        try {
                                            api.patchAdminPost(post.id, if (post.status == "hidden") "published" else "hidden")
                                            refreshKey++
                                        } catch (e: Exception) {
                                            error = e.message
                                        }
                                    }
                                },
                                shape = RoundedCornerShape(50)
                            ) {
                                Text(if (post.status == "hidden") "Yayınla" else "Gizle")
                            }
                            TextButton(onClick = { confirmDeletePost = post.id }) {
                                Text("Sil", color = MaterialTheme.colorScheme.error)
                            }
                        }
                        if (confirmDeletePost == post.id) {
                            Spacer(modifier = Modifier.height(8.dp))
                            Surface(color = MaterialTheme.colorScheme.errorContainer.copy(alpha = 0.6f), shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth()) {
                                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)) {
                                    Text("Bu kod kalıcı silinsin mi?", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onErrorContainer, modifier = Modifier.weight(1f))
                                    TextButton(onClick = { confirmDeletePost = null }) { Text("Vazgeç") }
                                    Button(
                                        onClick = {
                                            scope.launch {
                                                try {
                                                    api.deletePost(post.id)
                                                    confirmDeletePost = null
                                                    refreshKey++
                                                } catch (e: Exception) {
                                                    error = e.message
                                                }
                                            }
                                        },
                                        colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error, contentColor = MaterialTheme.colorScheme.onError),
                                        shape = RoundedCornerShape(50)
                                    ) { Text("Evet, Sil", fontWeight = FontWeight.SemiBold) }
                                }
                            }
                        }
                    }
                }
                if (posts.isEmpty() && !loading) {
                    Text("Kod bulunamadı.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
    }
}

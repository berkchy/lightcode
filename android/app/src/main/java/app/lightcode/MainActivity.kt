package app.lightcode

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.Image
import androidx.compose.foundation.clickable
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.filled.FavoriteBorder
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.List
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Send
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {

    var pendingAuthCode by mutableStateOf<String?>(null)
    var pendingAuthError by mutableStateOf(false)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        handleIntent(intent)
        setContent {
            LightcodeTheme {
                LightcodeRoot(this)
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIntent(intent)
    }

    private fun handleIntent(intent: Intent?) {
        val data = intent?.data ?: return
        if (data.scheme == "lightcode" && data.host == "auth") {
            data.getQueryParameter("code")?.let { pendingAuthCode = it }
            if (data.getQueryParameter("error") != null) {
                pendingAuthError = true
            }
        }
    }
}

enum class Screen { Home, Detail, Login, Account, MyPosts, Share, Profile, Admin }
enum class Tab { Home, MyPosts, Share, Account, Admin }

@Composable
fun LightcodeRoot(activity: MainActivity) {
    val context = LocalContext.current
    val store = remember { TokenStore(context) }
    val tokenState = remember { mutableStateOf(store.get()) }
    var token by tokenState
    val api = remember(tokenState) { ApiClient { tokenState.value } }

    var me by remember { mutableStateOf<MeUser?>(null) }
    var meStats by remember { mutableStateOf<MeStats?>(null) }
    var meError by remember { mutableStateOf<String?>(null) }
    var meRefresh by remember { mutableIntStateOf(0) }

    var screen by remember { mutableStateOf(Screen.Home) }
    var detailSlug by remember { mutableStateOf<String?>(null) }
    var profileUsername by remember { mutableStateOf<String?>(null) }
    var shareInitial by remember { mutableStateOf<PostDetail?>(null) }
    var shareKey by remember { mutableIntStateOf(0) }
    var authError by remember { mutableStateOf<String?>(null) }

    val scope = rememberCoroutineScope()

    fun openDetail(slug: String) {
        detailSlug = slug
        screen = Screen.Detail
    }
    fun openProfile(username: String) {
        profileUsername = username
        screen = Screen.Profile
    }
    fun onLoginSuccess(newToken: String, user: MeUser) {
        store.set(newToken)
        token = newToken
        me = user
        authError = null
        activity.pendingAuthCode = null
        activity.pendingAuthError = false
        screen = Screen.Account
    }
    fun navigate(tab: Tab) {
        when (tab) {
            Tab.Home -> screen = Screen.Home
            Tab.MyPosts -> screen = if (token != null) Screen.MyPosts else Screen.Login
            Tab.Share -> {
                if (token != null) {
                    shareInitial = null
                    shareKey++
                    screen = Screen.Share
                } else {
                    screen = Screen.Login
                }
            }
            Tab.Account -> screen = Screen.Account
            Tab.Admin -> {
                val role = me?.role
                screen = when {
                    role == "admin" || role == "moderator" -> Screen.Admin
                    token != null -> Screen.Account
                    else -> Screen.Login
                }
            }
        }
    }

    LaunchedEffect(token, meRefresh) {
        val t = token
        if (t != null) {
            try {
                val (u, s) = api.getMe()
                me = u
                meStats = s
                meError = null
            } catch (e: ApiException) {
                meError = e.message
                if (e.message?.contains("Giriş") == true) {
                    store.clear()
                    token = null
                    me = null
                    meStats = null
                }
            } catch (e: Exception) {
                meError = e.message ?: "Bağlantı hatası"
            }
        } else {
            me = null
            meStats = null
        }
    }

    LaunchedEffect(activity.pendingAuthCode) {
        val code = activity.pendingAuthCode
        if (code != null) {
            activity.pendingAuthCode = null
            try {
                val (tok, user) = api.loginWithCode(code)
                onLoginSuccess(tok, user)
            } catch (e: Exception) {
                authError = "Discord girişi tamamlanamadı. Tekrar dene veya kod ile giriş yap."
                screen = Screen.Login
            }
        }
    }

    LaunchedEffect(activity.pendingAuthError) {
        if (activity.pendingAuthError) {
            activity.pendingAuthError = false
            authError = "Discord girişi tamamlanamadı. Tekrar dene veya kod ile giriş yap."
            screen = Screen.Login
        }
    }

    val isManager = me?.role == "admin" || me?.role == "moderator"
    val currentTab = when (screen) {
        Screen.MyPosts -> Tab.MyPosts
        Screen.Share -> Tab.Share
        Screen.Account, Screen.Login -> Tab.Account
        Screen.Admin -> Tab.Admin
        else -> Tab.Home
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        bottomBar = {
            BottomNav(currentTab, isManager) { tab -> navigate(tab) }
        }
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
        ) {
            when (screen) {
                Screen.Home -> HomeScreen(
                    api = api,
                    token = token,
                    me = me,
                    onOpenPost = { openDetail(it) },
                    onLogin = { screen = Screen.Login },
                    onShare = { navigate(Tab.Share) },
                    onAccount = { screen = Screen.Account }
                )
                Screen.Detail -> key(detailSlug) {
                    DetailScreen(
                        slug = detailSlug ?: "",
                        api = api,
                        token = token,
                        me = me,
                        onBack = { screen = Screen.Home },
                        onLogin = { screen = Screen.Login },
                        onProfile = { openProfile(it) },
                        onOpenPost = { openDetail(it) }
                    )
                }
                Screen.Login -> LoginScreen(
                    api = api,
                    authError = authError,
                    onBack = { screen = Screen.Home },
                    onSuccess = { tok, user -> onLoginSuccess(tok, user) },
                    onDiscordLogin = {
                        val intent = Intent(Intent.ACTION_VIEW, Uri.parse("$API_BASE/api/mobile/auth/discord"))
                        intent.addCategory(Intent.CATEGORY_BROWSABLE)
                        context.startActivity(intent)
                    }
                )
                Screen.Account -> AccountScreen(
                    token = token,
                    me = me,
                    stats = meStats,
                    error = meError,
                    onRetry = { meRefresh++ },
                    onLogin = { screen = Screen.Login },
                    onMyPosts = { screen = Screen.MyPosts },
                    onShare = { navigate(Tab.Share) },
                    onAdmin = { screen = Screen.Admin },
                    onOwnProfile = { me?.let { openProfile(it.username) } },
                    onLogout = {
                        scope.launch {
                            try { api.logout() } catch (e: Exception) { }
                            store.clear()
                            token = null
                            me = null
                            meStats = null
                            screen = Screen.Home
                        }
                    },
                    onDeleteAccount = {
                        scope.launch {
                            try { api.deleteAccount() } catch (e: Exception) { }
                            store.clear()
                            token = null
                            me = null
                            meStats = null
                            screen = Screen.Home
                        }
                    }
                )
                Screen.MyPosts -> MyPostsScreen(
                    api = api,
                    token = token,
                    onBack = { screen = Screen.Account },
                    onOpen = { openDetail(it) },
                    onEdit = { d ->
                        shareInitial = d
                        shareKey++
                        screen = Screen.Share
                    },
                    onCreateNew = {
                        shareInitial = null
                        shareKey++
                        screen = Screen.Share
                    },
                    onLogin = { screen = Screen.Login }
                )
                Screen.Share -> key(shareKey) {
                    ShareScreen(
                        api = api,
                        token = token,
                        initial = shareInitial,
                        canShare = me?.let { it.canShare || it.role != "user" } ?: false,
                        onDone = { slug -> openDetail(slug) },
                        onBack = { screen = Screen.Account }
                    )
                }
                Screen.Profile -> ProfileScreen(
                    username = profileUsername ?: "",
                    api = api,
                    token = token,
                    onBack = { screen = Screen.Home },
                    onOpenPost = { openDetail(it) }
                )
                Screen.Admin -> AdminScreen(
                    api = api,
                    token = token,
                    isAdmin = me?.role == "admin",
                    onBack = { screen = Screen.Account }
                )
            }
        }
    }
}

@Composable
fun BottomNav(current: Tab, showAdmin: Boolean, onNavigate: (Tab) -> Unit) {
    val colors = MaterialTheme.colorScheme
    NavigationBar(containerColor = colors.surfaceContainer) {
        val items = mutableListOf(
            Triple(Tab.Home, "Ana Sayfa", Icons.Filled.Home),
            Triple(Tab.MyPosts, "Kodlarım", Icons.Filled.List),
            Triple(Tab.Share, "Paylaş", Icons.Filled.Add),
            Triple(Tab.Account, "Hesabım", Icons.Filled.Person)
        )
        if (showAdmin) {
            items.add(Triple(Tab.Admin, "Yönetim", Icons.Filled.Settings))
        }
        items.forEach { (tab, label, icon) ->
            NavigationBarItem(
                selected = current == tab,
                onClick = { onNavigate(tab) },
                icon = { Icon(icon, contentDescription = label) },
                label = { Text(label) },
                colors = NavigationBarItemDefaults.colors(
                    selectedIconColor = colors.onPrimaryContainer,
                    indicatorColor = colors.primaryContainer,
                    selectedTextColor = colors.primary,
                    unselectedIconColor = colors.onSurfaceVariant,
                    unselectedTextColor = colors.onSurfaceVariant
                )
            )
        }
    }
}

@Composable
fun HomeScreen(
    api: ApiClient,
    token: String?,
    me: MeUser?,
    onOpenPost: (String) -> Unit,
    onLogin: () -> Unit,
    onShare: () -> Unit,
    onAccount: () -> Unit
) {
    var query by remember { mutableStateOf("") }
    var typeIdx by remember { mutableIntStateOf(0) }
    var sortIdx by remember { mutableIntStateOf(0) }
    var posts by remember { mutableStateOf<List<PostSummary>>(emptyList()) }
    var loading by remember { mutableStateOf(true) }
    var error by remember { mutableStateOf<String?>(null) }
    var refreshKey by remember { mutableIntStateOf(0) }

    LaunchedEffect(query, typeIdx, sortIdx, token, refreshKey) {
        loading = true
        error = null
        delay(350)
        try {
            val typeVal = listOf("", "bdscript", "bdscript2", "bdscript-unstable")[typeIdx]
            val sortVal = listOf("newest", "views", "likes")[sortIdx]
            posts = api.getPosts(query, typeVal, sortVal)
        } catch (e: Exception) {
            error = e.message ?: "Bağlantı hatası"
        }
        loading = false
    }

    Column(modifier = Modifier.fillMaxSize()) {
        // Üst bar (site ile aynı)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Image(
                painter = painterResource(R.drawable.logo),
                contentDescription = "Lightcode logosu",
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .size(40.dp)
                    .clip(RoundedCornerShape(14.dp))
            )
            Spacer(modifier = Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Row {
                    Text("Light", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onSurface)
                    Text("code", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.primary)
                }
                Text(
                    text = "Kodunun tek değer gördüğü yer Lightcode A.Ş.",
                    fontSize = 9.sp,
                    lineHeight = 11.sp,
                    fontWeight = FontWeight.Medium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.6f)
                )
            }
            IconButton(onClick = { refreshKey++ }) {
                Icon(Icons.Filled.Refresh, contentDescription = "Yenile", tint = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            if (me != null) {
                RemoteAvatar(
                    url = me.avatarUrl,
                    name = me.displayName,
                    size = 36.dp,
                    modifier = Modifier.clip(CircleShape).clickable { onAccount() }
                )
            } else {
                FilledTonalButton(
                    onClick = onLogin,
                    shape = RoundedCornerShape(50),
                    colors = ButtonDefaults.filledTonalButtonColors(containerColor = MaterialTheme.colorScheme.surfaceContainerHigh)
                ) {
                    Text("Giriş Yap", fontWeight = FontWeight.SemiBold)
                }
            }
        }
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

        // Hap arama çubuğu
        Surface(
            color = MaterialTheme.colorScheme.surfaceContainerHigh,
            shape = RoundedCornerShape(50),
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 12.dp)
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.padding(start = 16.dp, end = 6.dp, top = 6.dp, bottom = 6.dp)
            ) {
                Icon(Icons.Filled.Search, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(20.dp))
                Spacer(modifier = Modifier.width(8.dp))
                BasicTextField(
                    value = query,
                    onValueChange = { query = it },
                    modifier = Modifier.weight(1f),
                    textStyle = TextStyle(fontFamily = GoogleSans, fontSize = 16.sp, color = MaterialTheme.colorScheme.onSurface),
                    keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                    keyboardActions = KeyboardActions(onSearch = { refreshKey++ }),
                    decorationBox = { inner ->
                        if (query.isEmpty()) {
                            Text("Kod ara...", color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.7f), fontSize = 16.sp)
                        }
                        inner()
                    }
                )
                Button(
                    onClick = { refreshKey++ },
                    shape = RoundedCornerShape(50),
                    colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary, contentColor = MaterialTheme.colorScheme.onPrimary),
                    contentPadding = PaddingValues(horizontal = 20.dp, vertical = 8.dp)
                ) {
                    Text("Ara", fontWeight = FontWeight.SemiBold)
                }
            }
        }

        // Filtre çipleri
        Row(
            modifier = Modifier
                .horizontalScroll(rememberScrollState())
                .padding(horizontal = 16.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            val labels = listOf("Tümü", "BDScript", "BDScript 2", "BDScript Unstable")
            labels.forEachIndexed { i, label ->
                M3Chip(label, typeIdx == i, { typeIdx = i })
            }
        }
        Spacer(modifier = Modifier.height(10.dp))

        // Sıralama (segmentli görünüm)
        Surface(
            color = Color.Transparent,
            shape = RoundedCornerShape(50),
            border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
        ) {
            Row(modifier = Modifier.padding(4.dp)) {
                val labels = listOf("En Yeni", "Çok Görüntülenen", "Çok Beğenilen")
                labels.forEachIndexed { i, label ->
                    val selected = sortIdx == i
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(50))
                            .background(if (selected) MaterialTheme.colorScheme.surfaceContainerHighest else Color.Transparent)
                            .clickable { sortIdx = i }
                            .padding(vertical = 9.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            label,
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
                            color = if (selected) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }

        Spacer(modifier = Modifier.height(12.dp))

        when {
            loading && posts.isEmpty() -> LoadingBlock("Kodlar yükleniyor...")
            error != null && posts.isEmpty() -> ErrorCard(error!!) { refreshKey++ }
            posts.isEmpty() -> {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f)
                        .padding(24.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center
                ) {
                    if (query.isBlank() && typeIdx == 0) {
                        Text("Henüz kod yok", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurface)
                        Spacer(modifier = Modifier.height(16.dp))
                        Button(
                            onClick = onShare,
                            shape = RoundedCornerShape(50),
                            colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary, contentColor = MaterialTheme.colorScheme.onPrimary)
                        ) {
                            Text("Kod Paylaş", fontWeight = FontWeight.SemiBold)
                        }
                    } else {
                        Icon(Icons.Filled.FavoriteBorder, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.5f), modifier = Modifier.size(56.dp))
                        Spacer(modifier = Modifier.height(12.dp))
                        Text("Kod bulunamadı", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                        Text("Arama sonucuna uygun kod yok.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
            else -> LazyColumn(
                modifier = Modifier.weight(1f),
                contentPadding = PaddingValues(horizontal = 16.dp, vertical = 4.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                items(posts, key = { it.id }) { post ->
                    PostCard(post) { onOpenPost(post.slug) }
                }
                item { Spacer(modifier = Modifier.height(8.dp)) }
            }
        }
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun DetailScreen(
    slug: String,
    api: ApiClient,
    token: String?,
    me: MeUser?,
    onBack: () -> Unit,
    onLogin: () -> Unit,
    onProfile: (String) -> Unit,
    onOpenPost: (String) -> Unit
) {
    BackHandler { onBack() }
    var detail by remember(slug) { mutableStateOf<PostDetail?>(null) }
    var loading by remember(slug) { mutableStateOf(true) }
    var error by remember(slug) { mutableStateOf<String?>(null) }
    var refreshKey by remember(slug) { mutableIntStateOf(0) }
    var selectedFile by remember(slug) { mutableIntStateOf(0) }
    var showLikers by remember(slug) { mutableStateOf(false) }
    var likeBusy by remember(slug) { mutableStateOf(false) }
    var likeError by remember(slug) { mutableStateOf<String?>(null) }
    val scope = rememberCoroutineScope()
    val clipboard = LocalClipboardManager.current

    LaunchedEffect(slug, token, refreshKey) {
        loading = true
        error = null
        try {
            detail = api.getDetail(slug)
            selectedFile = 0
        } catch (e: Exception) {
            error = e.message ?: "Bağlantı hatası"
        }
        loading = false
    }

    Column(modifier = Modifier.fillMaxSize()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 10.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            IconButton(onClick = onBack) {
                Icon(Icons.Filled.ArrowBack, contentDescription = "Geri", tint = MaterialTheme.colorScheme.primary)
            }
            Text("Tüm Kodlar", color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.SemiBold)
            Spacer(modifier = Modifier.weight(1f))
            Text(APP_VERSION, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))

        when {
            loading && detail == null -> LoadingBlock("Kod yükleniyor...")
            error != null && detail == null -> Box(modifier = Modifier.padding(16.dp)) {
                ErrorCard(error!!) { refreshKey++ }
            }
            else -> detail?.let { d ->
                DetailContent(
                    d = d,
                    api = api,
                    token = token,
                    me = me,
                    selectedFile = selectedFile,
                    onSelectFile = { selectedFile = it },
                    onCopy = { clipboard.setText(AnnotatedString(it)) },
                    onProfile = { onProfile(d.author.username) },
                    onLogin = onLogin,
                    onToggleLike = {
                        if (token == null) {
                            onLogin()
                        } else if (!likeBusy) {
                            likeBusy = true
                            likeError = null
                            val prevLiked = d.liked
                            val prevCount = d.likeCount
                            detail = d.copy(liked = !prevLiked, likeCount = if (!prevLiked) prevCount + 1 else (prevCount - 1).coerceAtLeast(0))
                            scope.launch {
                                try {
                                    val (liked, count) = api.toggleLike(d.id)
                                    detail = d.copy(liked = liked, likeCount = count)
                                } catch (e: Exception) {
                                    detail = d.copy(liked = prevLiked, likeCount = prevCount)
                                    likeError = e.message
                                }
                                likeBusy = false
                            }
                        }
                    },
                    onShowLikers = { showLikers = true },
                    likeError = likeError,
                    onReload = { refreshKey++ },
                    onOpenPost = { onOpenPost(it) }
                )
            }
        }
    }

    val currentDetail = detail
    if (showLikers && currentDetail != null) {
        AlertDialog(
            onDismissRequest = { showLikers = false },
            icon = {
                Surface(color = MaterialTheme.colorScheme.primaryContainer, shape = CircleShape) {
                    Icon(Icons.Filled.Favorite, contentDescription = null, tint = MaterialTheme.colorScheme.onPrimaryContainer, modifier = Modifier.padding(10.dp))
                }
            },
            title = { Text("Kalp Atanlar", fontWeight = FontWeight.Bold) },
            text = {
                Column(
                    modifier = Modifier
                        .heightIn(max = 380.dp)
                        .verticalScroll(rememberScrollState())
                ) {
                    Text("${currentDetail.likeCount} beğeni", color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium)
                    Spacer(modifier = Modifier.height(12.dp))
                    if (currentDetail.likers.isEmpty()) {
                        Text("Henüz kalp atan yok.", color = MaterialTheme.colorScheme.onSurfaceVariant)
                    } else {
                        currentDetail.likers.forEach { liker ->
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 6.dp)
                            ) {
                                RemoteAvatar(liker.avatarUrl, liker.globalName ?: liker.username, 40.dp)
                                Spacer(modifier = Modifier.width(12.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(liker.globalName ?: liker.username, fontWeight = FontWeight.SemiBold)
                                    Text("@${liker.username}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                                Icon(Icons.Filled.Favorite, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(20.dp))
                            }
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { showLikers = false }) {
                    Text("Tamam", fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.primary)
                }
            },
            shape = RoundedCornerShape(28.dp),
            containerColor = MaterialTheme.colorScheme.surfaceContainerHigh
        )
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun DetailContent(
    d: PostDetail,
    api: ApiClient,
    token: String?,
    me: MeUser?,
    selectedFile: Int,
    onSelectFile: (Int) -> Unit,
    onCopy: (String) -> Unit,
    onProfile: () -> Unit,
    onLogin: () -> Unit,
    onToggleLike: () -> Unit,
    onShowLikers: () -> Unit,
    likeError: String?,
    onReload: () -> Unit,
    onOpenPost: (String) -> Unit
) {
    val scope = rememberCoroutineScope()
    var topDraft by remember(d.id) { mutableStateOf("") }
    var replyToId by remember(d.id) { mutableStateOf<String?>(null) }
    var replyDraft by remember(d.id) { mutableStateOf("") }
    var commentError by remember(d.id) { mutableStateOf<String?>(null) }
    var commentBusy by remember(d.id) { mutableStateOf(false) }
    var confirmDeleteComment by remember(d.id) { mutableStateOf<String?>(null) }
    var related by remember(d.scriptType) { mutableStateOf<List<PostSummary>>(emptyList()) }
    val codeScrollState = rememberScrollState()
    LaunchedEffect(selectedFile, d.id) {
        codeScrollState.scrollTo(0)
    }

    LaunchedEffect(d.scriptType) {
        try {
            related = api.getPosts(type = d.scriptType).filter { it.slug != d.slug }.take(3)
        } catch (e: Exception) {
            related = emptyList()
        }
    }

    fun submitComment(content: String, parentId: String?) {
        if (commentBusy || content.isBlank()) return
        commentBusy = true
        commentError = null
        scope.launch {
            try {
                api.addComment(d.id, content.trim(), parentId)
                topDraft = ""
                replyDraft = ""
                replyToId = null
                onReload()
            } catch (e: Exception) {
                commentError = e.message
            }
            commentBusy = false
        }
    }

    fun deleteComment(id: String) {
        scope.launch {
            try {
                api.deleteComment(id)
                confirmDeleteComment = null
                onReload()
            } catch (e: Exception) {
                commentError = e.message
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            ScriptBadge(d.scriptType)
            Text("${d.views} görüntülenme · ${d.files.size} dosya · ${datePart(d.createdAt)}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }

        Text(d.title, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)

        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier.fillMaxWidth()
        ) {
            RemoteAvatar(d.author.avatarUrl, d.author.globalName ?: d.author.username, 40.dp)
            Spacer(modifier = Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(d.author.globalName ?: d.author.username, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                Text("@${d.author.username}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            TextButton(onClick = onProfile) {
                Text("Profil", color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.SemiBold)
            }
        }

        // Beğen butonu (tıkla: beğen, basılı tut: kalp atanlar)
        Column {
            Surface(
                color = if (d.liked) MaterialTheme.colorScheme.primary else Color.Transparent,
                shape = RoundedCornerShape(50),
                border = BorderStroke(1.dp, if (d.liked) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.outlineVariant),
                modifier = Modifier.combinedClickable(
                    onClick = { onToggleLike() },
                    onLongClick = { onShowLikers() }
                )
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier.padding(horizontal = 20.dp, vertical = 10.dp)
                ) {
                    Icon(
                        Icons.Filled.Favorite,
                        contentDescription = "Beğen",
                        tint = if (d.liked) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(modifier = Modifier.width(8.dp))
                    Text(
                        d.likeCount.toString(),
                        style = MaterialTheme.typography.labelLarge,
                        fontWeight = FontWeight.SemiBold,
                        color = if (d.liked) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurface
                    )
                }
            }
            if (token == null) {
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    "Beğenmek için giriş yap (basılı tutarak kalp atanları görebilirsin)",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            if (likeError != null) {
                Spacer(modifier = Modifier.height(4.dp))
                Text(likeError, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
            }
        }

        if (d.description.isNotBlank()) {
            SectionCard {
                Text("AÇIKLAMA", style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.onSurfaceVariant, letterSpacing = 1.sp)
                Spacer(modifier = Modifier.height(8.dp))
                Text(d.description, style = MaterialTheme.typography.bodyLarge)
            }
        }

        Text("Dosyalar", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold)
        Row(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            modifier = Modifier.horizontalScroll(rememberScrollState())
        ) {
            d.files.forEachIndexed { i, file ->
                M3Chip(file.filename, selectedFile == i, { onSelectFile(i) })
            }
        }
        val selected = d.files.getOrNull(selectedFile)
        if (selected != null) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.FavoriteBorder, contentDescription = null, tint = MaterialTheme.colorScheme.onSurfaceVariant, modifier = Modifier.size(18.dp))
                Spacer(modifier = Modifier.width(6.dp))
                Text(selected.filename, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f))
                TextButton(onClick = { onCopy(selected.content) }) {
                    Text("Kopyala", color = MaterialTheme.colorScheme.primary, fontWeight = FontWeight.SemiBold)
                }
            }
            Surface(
                color = MaterialTheme.colorScheme.surfaceContainerLowest,
                shape = RoundedCornerShape(16.dp),
                border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f)),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    selected.content,
                    fontFamily = FontFamily.Monospace,
                    fontSize = 13.sp,
                    lineHeight = 19.sp,
                    modifier = Modifier
                        .heightIn(max = 380.dp)
                        .verticalScroll(codeScrollState)
                        .padding(14.dp)
                )
            }
        }

        if (d.variables.isNotEmpty()) {
            SectionCard {
                Text("Değişkenler", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                Spacer(modifier = Modifier.height(4.dp))
                Text("Bu kodda kullanmadan önce değiştirmen gereken değişkenler.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Spacer(modifier = Modifier.height(10.dp))
                d.variables.forEach { entry ->
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(vertical = 3.dp)) {
                        Surface(color = MaterialTheme.colorScheme.primaryContainer, shape = RoundedCornerShape(8.dp)) {
                            Text(entry.variable, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.onPrimaryContainer, modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp), style = MaterialTheme.typography.bodyMedium)
                        }
                        Spacer(modifier = Modifier.width(10.dp))
                        Text("→", color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Spacer(modifier = Modifier.width(10.dp))
                        if (entry.value.isEmpty()) {
                            Text("Değer belirtilmemiş", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        } else {
                            Text(entry.value, fontFamily = FontFamily.Monospace, style = MaterialTheme.typography.bodyMedium)
                        }
                    }
                }
            }
        }

        // Yorumlar
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Yorumlar", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold)
            Surface(color = MaterialTheme.colorScheme.surfaceContainerHigh, shape = RoundedCornerShape(50)) {
                Text(d.commentCount.toString(), style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold, modifier = Modifier.padding(horizontal = 10.dp, vertical = 3.dp))
            }
        }

        if (commentError != null) {
            ErrorCard(commentError!!)
        }

        if (me != null && !d.currentUserHasCommented) {
            Row(modifier = Modifier.fillMaxWidth()) {
                RemoteAvatar(me.avatarUrl, me.displayName, 40.dp)
                Spacer(modifier = Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    OutlinedTextField(
                        value = topDraft,
                        onValueChange = { topDraft = it },
                        placeholder = { Text("Yorum yaz...") },
                        modifier = Modifier.fillMaxWidth(),
                        minLines = 2,
                        shape = RoundedCornerShape(24.dp),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = MaterialTheme.colorScheme.surfaceContainerLowest,
                            unfocusedContainerColor = MaterialTheme.colorScheme.surfaceContainerLowest,
                            focusedBorderColor = MaterialTheme.colorScheme.primary,
                            unfocusedBorderColor = MaterialTheme.colorScheme.outlineVariant
                        )
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                        Button(
                            onClick = { submitComment(topDraft, null) },
                            enabled = !commentBusy && topDraft.isNotBlank(),
                            shape = RoundedCornerShape(50)
                        ) {
                            Icon(Icons.Filled.Send, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Yorum Yap", fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }
        } else if (me != null) {
            SectionCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Surface(color = MaterialTheme.colorScheme.primaryContainer, shape = CircleShape) {
                        Icon(Icons.Filled.Check, contentDescription = null, tint = MaterialTheme.colorScheme.onPrimaryContainer, modifier = Modifier.padding(10.dp).size(24.dp))
                    }
                    Spacer(modifier = Modifier.width(14.dp))
                    Column {
                        Text("Bu kodda yorum hakkını kullandın", fontWeight = FontWeight.SemiBold)
                        Text("Her kodda bir yorum hakkın var. Yorumunu silersen yeniden yazabilirsin.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
            }
        } else {
            SectionCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Surface(color = MaterialTheme.colorScheme.primaryContainer, shape = CircleShape) {
                        Icon(Icons.Filled.Person, contentDescription = null, tint = MaterialTheme.colorScheme.onPrimaryContainer, modifier = Modifier.padding(10.dp).size(24.dp))
                    }
                    Spacer(modifier = Modifier.width(14.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text("Yorum yapmak için giriş yap", fontWeight = FontWeight.SemiBold)
                        Text("Kod hakkında soru sormak veya geri bildirim paylaşmak için Discord hesabınla giriş yap.", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    Button(onClick = onLogin, shape = RoundedCornerShape(50)) {
                        Text("Giriş Yap", fontWeight = FontWeight.SemiBold)
                    }
                }
            }
        }

        if (d.comments.isEmpty()) {
            Text("Henüz yorum yok.", color = MaterialTheme.colorScheme.onSurfaceVariant)
        }

        d.comments.forEach { thread ->
            Column {
                Row(modifier = Modifier.fillMaxWidth()) {
                    RemoteAvatar(thread.author.avatarUrl, thread.author.globalName ?: thread.author.username, 36.dp)
                    Spacer(modifier = Modifier.width(12.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Text(thread.author.globalName ?: thread.author.username, fontWeight = FontWeight.SemiBold)
                            Text("@${thread.author.username}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Text(datePart(thread.createdAt), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Spacer(modifier = Modifier.height(2.dp))
                        Text(thread.content, style = MaterialTheme.typography.bodyLarge)
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            if (me != null && !thread.currentUserReplied) {
                                TextButton(onClick = { replyToId = thread.id; replyDraft = "" }) {
                                    Text("Yanıtla", color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                            }
                            if (thread.currentUserReplied) {
                                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp)) {
                                    Icon(Icons.Filled.Check, contentDescription = null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(16.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Yanıt verdin", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                }
                            }
                            if (thread.canDelete) {
                                TextButton(onClick = { confirmDeleteComment = thread.id }) {
                                    Text("Sil", color = MaterialTheme.colorScheme.error)
                                }
                            }
                        }
                        if (confirmDeleteComment == thread.id) {
                            Surface(color = MaterialTheme.colorScheme.errorContainer.copy(alpha = 0.6f), shape = RoundedCornerShape(16.dp), modifier = Modifier.fillMaxWidth()) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp)
                                ) {
                                    Text(
                                        if (thread.replies.isNotEmpty()) "Bu yorum ve yanıtları silinsin mi?" else "Bu yorum silinsin mi?",
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = MaterialTheme.colorScheme.onErrorContainer,
                                        modifier = Modifier.weight(1f)
                                    )
                                    TextButton(onClick = { confirmDeleteComment = null }) { Text("Vazgeç") }
                                    Button(
                                        onClick = { deleteComment(thread.id) },
                                        colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.error, contentColor = MaterialTheme.colorScheme.onError),
                                        shape = RoundedCornerShape(50)
                                    ) { Text("Sil", fontWeight = FontWeight.SemiBold) }
                                }
                            }
                            Spacer(modifier = Modifier.height(8.dp))
                        }
                        if (replyToId == thread.id && me != null) {
                            Row(modifier = Modifier.fillMaxWidth()) {
                                RemoteAvatar(me.avatarUrl, me.displayName, 32.dp)
                                Spacer(modifier = Modifier.width(10.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    OutlinedTextField(
                                        value = replyDraft,
                                        onValueChange = { replyDraft = it },
                                        placeholder = { Text("@${thread.author.username} kullanıcısına yanıt yaz...") },
                                        modifier = Modifier.fillMaxWidth(),
                                        minLines = 2,
                                        shape = RoundedCornerShape(20.dp),
                                        colors = OutlinedTextFieldDefaults.colors(
                                            focusedContainerColor = MaterialTheme.colorScheme.surfaceContainerLowest,
                                            unfocusedContainerColor = MaterialTheme.colorScheme.surfaceContainerLowest,
                                            focusedBorderColor = MaterialTheme.colorScheme.primary,
                                            unfocusedBorderColor = MaterialTheme.colorScheme.outlineVariant
                                        )
                                    )
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        TextButton(onClick = { replyToId = null; replyDraft = "" }) { Text("Vazgeç") }
                                        Button(
                                            onClick = { submitComment(replyDraft, thread.id) },
                                            enabled = !commentBusy && replyDraft.isNotBlank(),
                                            shape = RoundedCornerShape(50)
                                        ) { Text("Yanıtla", fontWeight = FontWeight.SemiBold) }
                                    }
                                }
                            }
                        }
                    }
                }

                if (thread.replies.isNotEmpty()) {
                    Spacer(modifier = Modifier.height(10.dp))
                    Row(modifier = Modifier.height(IntrinsicSize.Max).padding(start = 48.dp)) {
                        Box(modifier = Modifier.width(2.dp).fillMaxHeight().background(MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.6f)))
                        Spacer(modifier = Modifier.width(14.dp))
                        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                            thread.replies.forEach { reply ->
                                Column {
                                    Row {
                                        RemoteAvatar(reply.author.avatarUrl, reply.author.globalName ?: reply.author.username, 32.dp)
                                        Spacer(modifier = Modifier.width(10.dp))
                                        Column(modifier = Modifier.weight(1f)) {
                                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                                                Text(reply.author.globalName ?: reply.author.username, fontWeight = FontWeight.SemiBold)
                                                Text("@${reply.author.username}", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                                Text(datePart(reply.createdAt), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                            }
                                            Text(reply.content, style = MaterialTheme.typography.bodyLarge)
                                            if (reply.canDelete) {
                                                TextButton(onClick = { deleteComment(reply.id) }) {
                                                    Text("Sil", color = MaterialTheme.colorScheme.error)
                                                }
                                            }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        if (related.isNotEmpty()) {
            Spacer(modifier = Modifier.height(6.dp))
            Text("Benzer kodlar", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.SemiBold)
            related.forEach { post ->
                PostCard(post) { onOpenPost(post.slug) }
            }
        }
        Spacer(modifier = Modifier.height(24.dp))
    }
}

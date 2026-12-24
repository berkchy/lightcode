package app.lightcode

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

const val API_BASE = "https://xlightcode.vercel.app"
const val APP_VERSION = "dev-0.04"

data class Author(val username: String, val globalName: String?, val avatarUrl: String)

data class PostSummary(
    val id: String,
    val slug: String,
    val title: String,
    val description: String,
    val scriptType: String,
    val status: String,
    val views: Long,
    val likeCount: Long,
    val liked: Boolean,
    val fileCount: Long,
    val createdAt: String,
    val author: Author
)

data class PostFile(val filename: String, val content: String)
data class PostVar(val variable: String, val value: String)
data class CommentItem(
    val id: String,
    val content: String,
    val createdAt: String,
    val author: Author,
    val canDelete: Boolean
)
data class CommentThread(
    val id: String,
    val content: String,
    val createdAt: String,
    val author: Author,
    val canDelete: Boolean,
    val currentUserReplied: Boolean,
    val replies: List<CommentItem>
)
data class PostDetail(
    val id: String,
    val slug: String,
    val title: String,
    val description: String,
    val scriptType: String,
    val views: Long,
    val likeCount: Long,
    val liked: Boolean,
    val createdAt: String,
    val author: Author,
    val files: List<PostFile>,
    val variables: List<PostVar>,
    val likers: List<Author>,
    val commentCount: Long,
    val comments: List<CommentThread>,
    val currentUserHasCommented: Boolean
)

data class MeUser(
    val id: String,
    val username: String,
    val globalName: String?,
    val avatarUrl: String,
    val role: String,
    val canShare: Boolean,
    val createdAt: String
) {
    val displayName: String get() = globalName ?: username
}

data class MeStats(val postCount: Long, val publishedCount: Long, val totalViews: Long, val totalLikes: Long)
data class ProfileData(
    val username: String,
    val globalName: String?,
    val avatarUrl: String,
    val role: String,
    val createdAt: String,
    val publishedCount: Long,
    val totalViews: Long,
    val totalLikes: Long,
    val posts: List<PostSummary>
) {
    val displayName: String get() = globalName ?: username
}
data class AdminUser(
    val id: String,
    val username: String,
    val globalName: String?,
    val avatarUrl: String,
    val role: String,
    val canShare: Boolean,
    val createdAt: String,
    val postCount: Long
) {
    val displayName: String get() = globalName ?: username
}

class ApiException(message: String) : Exception(message)

private fun JSONObject.s(key: String): String = optString(key, "")
private fun JSONObject.l(key: String): Long = optLong(key, 0)
private fun JSONObject.b(key: String): Boolean = optBoolean(key, false)
private fun JSONObject.arr(key: String): JSONArray = optJSONArray(key) ?: JSONArray()

private fun parseAuthor(o: JSONObject): Author = Author(
    username = o.s("username"),
    globalName = o.optString("globalName").ifBlank { null },
    avatarUrl = o.s("avatarUrl")
)

private fun parsePostSummary(o: JSONObject): PostSummary = PostSummary(
    id = o.s("id"),
    slug = o.s("slug"),
    title = o.s("title"),
    description = o.s("description"),
    scriptType = o.s("scriptType"),
    status = o.s("status"),
    views = o.l("views"),
    likeCount = o.l("likeCount"),
    liked = o.b("liked"),
    fileCount = o.l("fileCount"),
    createdAt = o.s("createdAt"),
    author = parseAuthor(o.optJSONObject("author") ?: JSONObject())
)

private fun parseCommentItem(o: JSONObject): CommentItem = CommentItem(
    id = o.s("id"),
    content = o.s("content"),
    createdAt = o.s("createdAt"),
    author = parseAuthor(o.optJSONObject("author") ?: JSONObject()),
    canDelete = o.b("canDelete")
)

private fun parseMeUser(o: JSONObject): MeUser = MeUser(
    id = o.s("id"),
    username = o.s("username"),
    globalName = o.optString("globalName").ifBlank { null },
    avatarUrl = o.s("avatarUrl"),
    role = o.s("role"),
    canShare = o.b("canShare"),
    createdAt = o.s("createdAt")
)

fun scriptLabel(value: String): String = when (value) {
    "bdscript2" -> "BDScript 2"
    "bdscript-unstable" -> "BDScript Unstable"
    else -> "BDScript"
}

fun roleLabel(role: String): String = when (role) {
    "admin" -> "Yönetici"
    "moderator" -> "Moderatör"
    else -> "Üye"
}

fun buildPostPayload(
    title: String,
    description: String,
    scriptType: String,
    files: List<Pair<String, String>>,
    variables: List<Pair<String, String>>
): JSONObject {
    val filesArr = JSONArray()
    for ((filename, content) in files) {
        filesArr.put(JSONObject().put("filename", filename).put("content", content))
    }
    val varsArr = JSONArray()
    for ((name, value) in variables) {
        if (name.trim().isEmpty() && value.trim().isEmpty()) continue
        varsArr.put(JSONObject().put("variable", name).put("value", value))
    }
    return JSONObject()
        .put("title", title)
        .put("description", description)
        .put("scriptType", scriptType)
        .put("files", filesArr)
        .put("variables", varsArr)
}

class ApiClient(private val tokenProvider: () -> String?) {

    private suspend fun call(method: String, path: String, body: JSONObject? = null): String =
        withContext(Dispatchers.IO) {
            val conn = (URL(API_BASE + path).openConnection() as HttpURLConnection).apply {
                requestMethod = method
                connectTimeout = 15000
                readTimeout = 20000
            }
            tokenProvider()?.takeIf { it.isNotBlank() }?.let {
                conn.setRequestProperty("Authorization", "Bearer $it")
            }
            if (body != null) {
                conn.doOutput = true
                conn.setRequestProperty("Content-Type", "application/json")
                conn.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.bufferedReader(Charsets.UTF_8)?.readText() ?: ""
            conn.disconnect()
            if (code !in 200..299) {
                val msg = try {
                    JSONObject(text).optString("error").ifBlank { null }
                } catch (e: Exception) {
                    null
                }
                throw ApiException(msg ?: "Sunucu hatası (HTTP $code)")
            }
            text
        }

    private suspend fun callObj(method: String, path: String, body: JSONObject? = null): JSONObject =
        try {
            JSONObject(call(method, path, body).ifBlank { "{}" })
        } catch (e: ApiException) {
            throw e
        } catch (e: Exception) {
            throw ApiException("Veri okunamadı: ${e.message}")
        }

    private suspend fun callArr(method: String, path: String, body: JSONObject? = null): JSONArray =
        try {
            JSONArray(call(method, path, body).ifBlank { "[]" })
        } catch (e: ApiException) {
            throw e
        } catch (e: Exception) {
            throw ApiException("Veri okunamadı: ${e.message}")
        }

    suspend fun getPosts(query: String = "", type: String = "", sort: String = "newest"): List<PostSummary> {
        val sb = StringBuilder("/api/posts?limit=100")
        if (query.isNotBlank()) sb.append("&q=").append(URLEncoder.encode(query.trim(), "UTF-8"))
        if (type.isNotBlank()) sb.append("&type=").append(type)
        sb.append("&sort=").append(sort)
        val arr = callArr("GET", sb.toString())
        return (0 until arr.length()).map { parsePostSummary(arr.getJSONObject(it)) }
    }

    suspend fun getDetail(slug: String): PostDetail {
        val o = callObj("GET", "/api/posts/$slug")
        val commentsArr = o.arr("comments")
        val threads = (0 until commentsArr.length()).map { i ->
            val t = commentsArr.getJSONObject(i)
            val repliesArr = t.arr("replies")
            CommentThread(
                id = t.s("id"),
                content = t.s("content"),
                createdAt = t.s("createdAt"),
                author = parseAuthor(t.optJSONObject("author") ?: JSONObject()),
                canDelete = t.b("canDelete"),
                currentUserReplied = t.b("currentUserReplied"),
                replies = (0 until repliesArr.length()).map { parseCommentItem(repliesArr.getJSONObject(it)) }
            )
        }
        val filesArr = o.arr("files")
        val varsArr = o.arr("variables")
        val likersArr = o.arr("likers")
        return PostDetail(
            id = o.s("id"),
            slug = o.s("slug"),
            title = o.s("title"),
            description = o.s("description"),
            scriptType = o.s("scriptType"),
            views = o.l("views"),
            likeCount = o.l("likeCount"),
            liked = o.b("liked"),
            createdAt = o.s("createdAt"),
            author = parseAuthor(o.optJSONObject("author") ?: JSONObject()),
            files = (0 until filesArr.length()).map {
                val f = filesArr.getJSONObject(it)
                PostFile(f.s("filename"), f.s("content"))
            },
            variables = (0 until varsArr.length()).map {
                val v = varsArr.getJSONObject(it)
                PostVar(v.s("variable"), v.s("value"))
            },
            likers = (0 until likersArr.length()).map { parseAuthor(likersArr.getJSONObject(it)) },
            commentCount = o.l("commentCount"),
            comments = threads,
            currentUserHasCommented = o.b("currentUserHasCommented")
        )
    }

    suspend fun loginWithCode(code: String): Pair<String, MeUser> {
        val o = callObj("POST", "/api/mobile/auth/code", JSONObject().put("code", code))
        return o.s("token") to parseMeUser(o.optJSONObject("user") ?: JSONObject())
    }

    suspend fun getMe(): Pair<MeUser, MeStats> {
        val o = callObj("GET", "/api/mobile/me")
        val st = o.optJSONObject("stats") ?: JSONObject()
        val stats = MeStats(st.l("postCount"), st.l("publishedCount"), st.l("totalViews"), st.l("totalLikes"))
        return parseMeUser(o.optJSONObject("user") ?: JSONObject()) to stats
    }

    suspend fun logout() {
        call("POST", "/api/mobile/auth/logout", JSONObject())
    }

    suspend fun deleteAccount() {
        call("DELETE", "/api/mobile/me")
    }

    suspend fun getMyPosts(): List<PostSummary> {
        val arr = callArr("GET", "/api/mobile/posts")
        return (0 until arr.length()).map { parsePostSummary(arr.getJSONObject(it)) }
    }

    suspend fun createPost(payload: JSONObject): Pair<String, String> {
        val o = callObj("POST", "/api/mobile/posts", payload)
        return o.s("id") to o.s("slug")
    }

    suspend fun updatePost(id: String, payload: JSONObject): Pair<String, String> {
        val o = callObj("PUT", "/api/mobile/posts/$id", payload)
        return o.s("id") to o.s("slug")
    }

    suspend fun deletePost(id: String) {
        call("DELETE", "/api/mobile/posts/$id")
    }

    suspend fun toggleLike(postId: String): Pair<Boolean, Long> {
        val o = callObj("POST", "/api/mobile/posts/$postId/like", JSONObject())
        return o.b("liked") to o.l("likeCount")
    }

    suspend fun addComment(postId: String, content: String, parentId: String?) {
        val body = JSONObject().put("content", content)
        if (parentId != null) body.put("parentId", parentId)
        callObj("POST", "/api/mobile/posts/$postId/comments", body)
    }

    suspend fun deleteComment(commentId: String) {
        call("DELETE", "/api/mobile/comments/$commentId")
    }

    suspend fun getProfile(username: String): ProfileData {
        val o = callObj("GET", "/api/mobile/users/$username")
        val st = o.optJSONObject("stats") ?: JSONObject()
        val postsArr = o.arr("posts")
        return ProfileData(
            username = o.s("username"),
            globalName = o.optString("globalName").ifBlank { null },
            avatarUrl = o.s("avatarUrl"),
            role = o.s("role"),
            createdAt = o.s("createdAt"),
            publishedCount = st.l("publishedCount"),
            totalViews = st.l("totalViews"),
            totalLikes = st.l("totalLikes"),
            posts = (0 until postsArr.length()).map { parsePostSummary(postsArr.getJSONObject(it)) }
        )
    }

    suspend fun getAdminUsers(): List<AdminUser> {
        val arr = callArr("GET", "/api/mobile/admin/users")
        return (0 until arr.length()).map { i ->
            val o = arr.getJSONObject(i)
            AdminUser(
                id = o.s("id"),
                username = o.s("username"),
                globalName = o.optString("globalName").ifBlank { null },
                avatarUrl = o.s("avatarUrl"),
                role = o.s("role"),
                canShare = o.b("canShare"),
                createdAt = o.s("createdAt"),
                postCount = o.l("postCount")
            )
        }
    }

    suspend fun patchAdminUser(id: String, body: JSONObject) {
        callObj("PATCH", "/api/mobile/admin/users/$id", body)
    }

    suspend fun getAdminPosts(): List<PostSummary> {
        val arr = callArr("GET", "/api/mobile/admin/posts")
        return (0 until arr.length()).map { parsePostSummary(arr.getJSONObject(it)) }
    }

    suspend fun patchAdminPost(id: String, status: String) {
        callObj("PATCH", "/api/mobile/admin/posts/$id", JSONObject().put("status", status))
    }
}

class TokenStore(context: Context) {
    private val prefs = context.getSharedPreferences("lightcode", Context.MODE_PRIVATE)

    fun get(): String? = prefs.getString("token", null)?.takeIf { it.isNotBlank() }

    fun set(token: String) {
        prefs.edit().putString("token", token).apply()
    }

    fun clear() {
        prefs.edit().remove("token").apply()
    }
}

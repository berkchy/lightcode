package app.lightcode

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle

/**
 * BDFD (BDScript) sozdizimi vurgulama — web ile ayni tema:
 * duz metin #9AE569, fonksiyonlar #73FBFF, kontrol akisi #A37FFC,
 * $nomention #FF77F9, parantez #FF4C4C (kalin), ayrac ; #FF484A (kalin).
 */
enum class BdsKind { Text, Function, Control, NoMention, Bracket, Semicolon }

data class BdsToken(val text: String, val kind: BdsKind)

private val CONTROL_FUNCTIONS = setOf(
    "catch", "else", "elseif", "endif", "endtry", "error", "if", "try"
)

fun tokenizeBds(code: String): List<BdsToken> {
    val tokens = mutableListOf<BdsToken>()
    var depth = 0
    var i = 0
    val textBuf = StringBuilder()

    fun flushText() {
        if (textBuf.isNotEmpty()) {
            tokens.add(BdsToken(textBuf.toString(), BdsKind.Text))
            textBuf.clear()
        }
    }

    fun push(text: String, kind: BdsKind) {
        flushText()
        val last = tokens.lastOrNull()
        if (last != null && last.kind == kind) {
            tokens[tokens.lastIndex] = last.copy(text = last.text + text)
        } else {
            tokens.add(BdsToken(text, kind))
        }
    }

    fun isIdentStart(ch: Char): Boolean = ch.isLetter() || ch == '_'
    fun isIdentChar(ch: Char): Boolean = ch.isLetterOrDigit() || ch == '_'

    while (i < code.length) {
        val ch = code[i]

        // Kacis: \[ \] \; \$ gibi kacisler duz metin olarak kalir.
        if (ch == '\\' && i + 1 < code.length) {
            textBuf.append(code[i]).append(code[i + 1])
            i += 2
            continue
        }

        if (ch == '$' && i + 1 < code.length && isIdentStart(code[i + 1])) {
            var j = i + 1
            while (j < code.length && isIdentChar(code[j])) j++
            val raw = code.substring(i, j)
            val name = raw.substring(1).lowercase()
            val kind = when {
                name == "nomention" -> BdsKind.NoMention
                name in CONTROL_FUNCTIONS -> BdsKind.Control
                else -> BdsKind.Function
            }
            push(raw, kind)
            i = j
            continue
        }

        if (ch == '[') {
            depth++
            push(ch.toString(), BdsKind.Bracket)
            i++
            continue
        }
        if (ch == ']') {
            if (depth > 0) depth--
            push(ch.toString(), BdsKind.Bracket)
            i++
            continue
        }
        if (ch == ';' && depth > 0) {
            push(ch.toString(), BdsKind.Semicolon)
            i++
            continue
        }

        textBuf.append(ch)
        i++
    }
    flushText()
    return tokens
}

private fun colorFor(kind: BdsKind): Color = when (kind) {
    BdsKind.Text -> Color(0xFF9AE569)
    BdsKind.Function -> Color(0xFF73FBFF)
    BdsKind.Control -> Color(0xFFA37FFC)
    BdsKind.NoMention -> Color(0xFFFF77F9)
    BdsKind.Bracket -> Color(0xFFFF4C4C)
    BdsKind.Semicolon -> Color(0xFFFF484A)
}

fun buildHighlightedBds(code: String): AnnotatedString = buildAnnotatedString {
    for (token in tokenizeBds(code)) {
        val style = if (token.kind == BdsKind.Bracket || token.kind == BdsKind.Semicolon) {
            SpanStyle(color = colorFor(token.kind), fontWeight = FontWeight.Bold)
        } else {
            SpanStyle(color = colorFor(token.kind))
        }
        withStyle(style) { append(token.text) }
    }
}

package dev.prahabrowser.comicsflocks

import android.app.Activity
import android.app.Dialog
import android.graphics.Bitmap
import android.graphics.pdf.PdfRenderer
import android.os.ParcelFileDescriptor
import android.text.Html
import android.util.Xml
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.widget.*
import org.json.JSONObject
import org.xmlpull.v1.XmlPullParser
import java.io.*
import java.net.URL
import javax.net.ssl.HttpsURLConnection
import java.util.zip.ZipFile

internal object BookFile {
    fun load(activity: Activity, link: String, cookies:String?, agent:String, referer:String): JSONObject {
        val original=URL(link)
        var url=original
        val file=File.createTempFile("edition", ".book", activity.cacheDir)
        var keep=false
        try {
            for(step in 0..5) {
                require(url.protocol=="https" && url.userInfo==null && url.port in listOf(-1,443))
                val host=url.host
                require(host==original.host || (original.host=="open.umn.edu" &&
                    (host in setOf("saylordotorg.github.io","math.dartmouth.edu","strapi-prd.redandyellow.co.za","2012books.lardbucket.org") ||
                    listOf("umn.edu","libretexts.org","openstax.org","pressbooks.pub","unizin.org").any { host==it || host.endsWith("."+it) })))
                val conn=url.openConnection() as HttpsURLConnection
                conn.instanceFollowRedirects=false
                conn.connectTimeout=8000
                conn.readTimeout=12000
                conn.setRequestProperty("User-Agent",agent)
                if(host==original.host) {
                    conn.setRequestProperty("Referer",referer)
                    cookies?.let { conn.setRequestProperty("Cookie",it) }
                }
                try {
                    if(conn.responseCode in 300..399) {
                        url=URL(url,conn.getHeaderField("Location"))
                        continue
                    }
                    require(conn.responseCode==200)
                    if(original.host=="open.umn.edu" && (host.endsWith(".libretexts.org") || host=="saylordotorg.github.io") &&
                        conn.contentType?.startsWith("text/html")==true) {
                        return JSONObject().put("chapterUrl",url.toString())
                    }
                    conn.inputStream.use { input ->
                        file.outputStream().use { out ->
                            val buffer=ByteArray(32768)
                            var count=0
                            while(true) {
                                val n=input.read(buffer)
                                if(n<0) break
                                count+=n
                                require(count<=256*1024*1024)
                                out.write(buffer,0,n)
                            }
                        }
                    }
                    val magic=file.inputStream().use { it.read() }
                    if(magic==37) {
                        PdfRenderer(ParcelFileDescriptor.open(file,ParcelFileDescriptor.MODE_READ_ONLY)).use { require(it.pageCount>0) }
                        keep=true
                        return JSONObject().put("pdf",file.name)
                    }
                    require(magic==80)
                    return JSONObject().put("text", epub(file))
                } finally { conn.disconnect() }
            }
            error("No edition")
        } finally { if(!keep) file.delete() }
    }

    private fun epub(file:File):String = ZipFile(file).use { zip ->
        var budget=12000000
        fun read(name:String):String {
            val entry=zip.getEntry(name)?:error("Missing chapter")
            require(entry.size in 0..budget.toLong())
            budget-=entry.size.toInt()
            return zip.getInputStream(entry).use { stream ->
                val bytes=ByteArray(entry.size.toInt())
                DataInputStream(stream).readFully(bytes)
                String(bytes,Charsets.UTF_8)
            }
        }
        fun tags(name:String, visit:(XmlPullParser)->Unit) {
            val parser=Xml.newPullParser()
            parser.setInput(read(name).reader())
            while(parser.next()!=XmlPullParser.END_DOCUMENT) if(parser.eventType==XmlPullParser.START_TAG) visit(parser)
        }
        var opf=""
        tags("META-INF/container.xml") { if(it.name=="rootfile" && opf.isEmpty()) opf=it.getAttributeValue(null,"full-path") }
        val pages=mutableMapOf<String,String>()
        val spine=mutableListOf<String>()
        tags(opf) {
            if(it.name=="item") pages[it.getAttributeValue(null,"id")]=it.getAttributeValue(null,"href")
            if(it.name=="itemref" && it.getAttributeValue(null,"linear")!="no") spine.add(it.getAttributeValue(null,"idref"))
        }
        val text=StringBuilder()
        for(id in spine) {
            val href=pages.getValue(id)
            val name=java.net.URI("/"+opf).resolve(href).path.removePrefix("/")
            val html=read(name).substringAfter("<body").substringAfter(">").substringBefore("</body>")
            @Suppress("DEPRECATION")
            text.append(Html.fromHtml(html).toString().trim()).append("\n\n")
            require(text.length<=4000000)
        }
        require(text.length>150)
        text.toString()
    }

    fun showPdf(activity:Activity, name:String, url:String) {
        val file=File(activity.cacheDir,name)
        val pdf=PdfRenderer(ParcelFileDescriptor.open(file,ParcelFileDescriptor.MODE_READ_ONLY))
        val dialog=Dialog(activity,android.R.style.Theme_Material_NoActionBar)
        val panel=LinearLayout(activity).apply { orientation=LinearLayout.VERTICAL; setBackgroundColor(0xff10372e.toInt()) }
        androidx.core.view.ViewCompat.setOnApplyWindowInsetsListener(panel) { v, insets ->
            val bars=insets.getInsets(androidx.core.view.WindowInsetsCompat.Type.systemBars())
            v.setPadding(bars.left,bars.top,bars.right,bars.bottom)
            insets
        }
        val nav=LinearLayout(activity)
        val image=ImageView(activity)
        val previous=Button(activity).apply { text="Previous" }
        val next=Button(activity).apply { text="Next" }
        val position=TextView(activity).apply { gravity=17; setTextColor(0xfffff3dc.toInt()) }
        val prefs=activity.getSharedPreferences("book-pages",0)
        var rotation=prefs.getInt("angle:$url",0)
        var page=prefs.getInt(url,0).coerceIn(0,pdf.pageCount-1)
        fun render() {
            pdf.openPage(page).use {
                val scale=2200f/maxOf(it.width,it.height)
                val bitmap=Bitmap.createBitmap(maxOf(1,(it.width*scale).toInt()),maxOf(1,(it.height*scale).toInt()),Bitmap.Config.ARGB_8888)
                bitmap.eraseColor(-1)
                it.render(bitmap,null,null,PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
                if(rotation!=0) {
                    val matrix=android.graphics.Matrix().apply { postRotate(rotation.toFloat()) }
                    image.setImageBitmap(Bitmap.createBitmap(bitmap,0,0,bitmap.width,bitmap.height,matrix,true))
                } else image.setImageBitmap(bitmap)
            }
            position.text="${page+1} / ${pdf.pageCount}"
            previous.isEnabled=page>0
            next.isEnabled=page+1<pdf.pageCount
            prefs.edit().putInt(url,page).apply()
        }
        fun display() {
            runCatching { render() }.onFailure {
                Toast.makeText(activity,"Unable to display this PDF page.",Toast.LENGTH_SHORT).show()
                dialog.dismiss()
            }
        }
        previous.setOnClickListener { page--;display() }
        next.setOnClickListener { page++;display() }
        val header=LinearLayout(activity)
        header.addView(Button(activity).apply { text="‹   Book Flock"; setOnClickListener {dialog.dismiss()} },LinearLayout.LayoutParams(0,-2,1f))
        header.addView(Button(activity).apply {
            text="Rotate"
            setOnClickListener {
                rotation=(rotation+90)%360
                prefs.edit().putInt("angle:$url",rotation).apply()
                display()
            }
        })
        panel.addView(header)
        panel.addView(image,LinearLayout.LayoutParams(MATCH_PARENT,0,1f))
        nav.addView(previous)
        nav.addView(position,LinearLayout.LayoutParams(0,MATCH_PARENT,1f))
        nav.addView(next)
        panel.addView(nav)
        dialog.setContentView(panel)
        dialog.setOnDismissListener { pdf.close(); file.delete() }
        dialog.show()
        display()
    }
}

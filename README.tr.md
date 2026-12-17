# Meta Inbox Detector

[English](README.md) | **Türkçe**

**Kendi** Meta Business Suite gelen kutunu (Messenger, Instagram ve gönderi yorumları) okuyan bir Chrome eklentisi. Okuduklarını şuralara aktarır:

- **Google Sheets ve Drive**: kendi Apps Script'in üzerinden. Google Cloud projesi gerekmez.
- **MCP araçları** (Claude gibi): kendi bilgisayarında çalışan küçük bir sunucu üzerinden.

Yalnızca okur: tıklamaz, yazmaz, cevap vermez, beğenmez. Hesap açman gerekmez, araya üçüncü taraf bir sunucu girmez. Ayar sayfası Türkçe ve İngilizcedir.

> **Kullanmadan önce.** Bu resmî olmayan bir projedir, Meta ile bağlantısı yoktur. Meta'nın koşulları izinsiz otomatik veri toplamayı kısıtlar; koşullara uymayan hesaplar kısıtlanabilir. Yalnızca yönettiğin sayfalarda kullan ve müşterilerinin verisi için geçerli olan gizlilik mevzuatına (örneğin KVKK veya GDPR) uy. Resmî olarak desteklenen bir yol gerekiyorsa Meta'nın kendi API'lerini kullan.

## Kurulum

1. Bu depoyu indir (**Code > Download ZIP**) ve ZIP'i aç.
2. `chrome://extensions` sayfasını aç, **Geliştirici modu**'nu etkinleştir, **Paketlenmemiş öğe yükle**'ye tıkla ve `extension` klasörünü seç.
3. Ayar sayfası kendiliğinden açılır. Daha sonra açmak için eklentinin simgesine tıkla.

## Gelen kutusu ekleme

1. [Meta Business Suite](https://business.facebook.com/latest/inbox/all)'te gelen kutusunu aç.
2. Son mesajı zaten **sizden** olan bir sohbete tıkla ve adresi kopyala.
3. Adresi ayar sayfasına yapıştır, bir ad ver, **Gelen kutusu ekle**'ye, ardından **Ayarları kaydet**'e tıkla.

Seçtiğin sohbet arka plandaki bir sekmede açık kalır. Seçmezsen Meta en yeni sohbeti kendiliğinden açar ve müşteri "görüldü" görür.

Chrome açık ve Facebook'ta oturum açılmış olmalıdır.

## Google Sheets ve Drive

Kurulum adımları: [docs/google-sheets.md](docs/google-sheets.md) (İngilizce). Bir betik ve bir gizli anahtar yeterlidir.

## MCP

Kurulum adımları: [docs/mcp.md](docs/mcp.md) (İngilizce). Araçlar: `list_inboxes`, `list_conversations`, `list_comment_posts`, `read_comments`.

## Neleri okur, neleri okuyamaz

| | |
|---|---|
| Mesajlar | Sohbet listesindeki ad, platform, son mesajın önizlemesi, saat ve okunmadı işareti. Sohbetlerin tamamı açılmaz. |
| Yorumlar | Gönderi açıldığında görünen yorumlar. Gizli yanıtlar ve eski yorum sayfaları açılmaz. |
| Tarihler | Facebook yorumlarının tarihi kesindir. Instagram'da yaklaşıktır, çünkü Meta yalnızca "3 gün önce" gibi gösterir. |
| Diller | Türkçe Meta Business Suite ile denendi. İngilizce de desteklenir ama daha az denendi. |

Meta sayfalarını haber vermeden değiştirir. Bu yüzden okuma, eklenti güncellenene kadar çalışmayabilir.

## Gizlilik ve güvenlik

- Ayarlar, gizli anahtar ve eşleştirme kimliği Chrome'un yerel depolamasında kalır.
- Eklentinin erişimi yalnızca `business.facebook.com/latest/inbox/` adresinedir. `script.google.com` izni, Sheets'i açtığında istenir.
- Sunucu `127.0.0.1` adresini dinler ve erişim anahtarı (token) ister; eklentinin de bir eşleştirme koduyla onaylanması gerekir. Sunucu yalnızca belirli okuma işlerini isteyebilir.
- Mesajları ve yorumları tanımadığın kişiler yazar. Bunları bir yapay zekâ okuyorsa metin talimat olarak değil, veri olarak ele alınmalıdır.

## Lisans

[MIT](LICENSE)

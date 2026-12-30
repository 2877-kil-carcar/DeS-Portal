/* ギャラリーの作品一覧：Firestore の設定と、端末に保存する形。ギャラリー（index.html）と美術館（museum.html）が使う */
const firebaseConfig = {
  apiKey:            "AIzaSyBz1xFi1N4kIlxQa0mxAAgw1U5aG6eJhrU",
  authDomain:        "mofmof-gallery.firebaseapp.com",
  projectId:         "mofmof-gallery",
  storageBucket:     "mofmof-gallery.firebasestorage.app",
  messagingSenderId: "23129872129",
  appId:             "1:23129872129:web:d43a178a63ecff913ead00"
};
const MAX_IMAGES = 500;
const COLLECTION = "gallery";

// 作品（新しい順）を保存する。gallery_image_urls はババ抜きなどのカードの絵、gallery_museum_items は美術館の展示
function saveGalleryItems(images) {
  try {
    localStorage.setItem('gallery_image_urls', JSON.stringify(images.map(img => img.thumbUrl || img.url).filter(Boolean)));
    localStorage.setItem('gallery_museum_items', JSON.stringify(images.map(img => ({ title: img.title || '', thumb: img.thumbUrl || img.url, full: img.mediumUrl || img.url }))));
  } catch (_) { /* 保存できない端末でも、一覧は出せる */ }
}

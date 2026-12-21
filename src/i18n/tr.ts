/**
 * Every user-facing string lives here. Components never hardcode text.
 * Tone: formal "siz" address, as the project spec requires.
 */

const CORNER_ORDINALS = ['İlk', 'İkinci', 'Üçüncü', 'Dördüncü'] as const;

/** "İkinci" for 2; a plain "5." past the four a quad has. */
function cornerOrdinal(position: number): string {
  return CORNER_ORDINALS[position - 1] ?? `${position}.`;
}

/** The side buttons, in English as asked; they stand for RL, L and R. */
const SIDE_LABELS = { RL: 'Right-Left', L: 'Left', R: 'Right' } as const;

/** The three side buttons, as the guide card lists them. */
const SIDE_CHOICES = `${SIDE_LABELS.RL}, ${SIDE_LABELS.L} ya da ${SIDE_LABELS.R}`;

export const tr = {
  app: {
    name: 'GeoSaha',
    tagline: 'Saha alanı ölçüm aracı',
  },

  common: {
    cancel: 'İptal',
    save: 'Kaydet',
    delete: 'Sil',
    edit: 'Düzenle',
    close: 'Kapat',
    back: 'Geri',
    continue: 'Devam',
    retry: 'Yeniden dene',
    ok: 'Tamam',
    loading: 'Yükleniyor…',
  },

  units: {
    meter: 'm',
  },

  mode: {
    quad: 'Dörtgen',
    free: 'Serbest',
  },

  map: {
    title: 'Ana harita',
    areasButton: 'Kayıtlı alanlar',
    areasCount: (count: number) => `${count} alan`,
    recenter: 'Konumuma git',
    mapType: 'Harita tipi',
    newMeasurement: 'Yeni Ölçüm',
    mapTypeHybrid: 'Hibrit',
    mapTypeSatellite: 'Uydu',
    mapTypeStandard: 'Standart',
    draftTitle: 'Yarım kalan ölçüm',
    draftPoints: 'Nokta',
    draftResume: 'Devam Et',
    draftDelete: 'Sil',
    draftDeleteConfirmTitle: 'Yarım kalan ölçüm silinsin mi?',
    draftDeleteConfirmBody:
      'Bu ölçümdeki noktalar ve yürünen iz kalıcı olarak silinir.',
    permissionTitle: 'Konum izni gerekli',
    permissionBody:
      'Alan ölçmek için uygulamanın konumunuzu görmesi gerekiyor. İzni vererek devam edebilirsiniz.',
    permissionAllow: 'İzin Ver',
    permissionOpenSettings: 'Ayarları Aç',
    servicesOffTitle: 'Konum servisi kapalı',
    servicesOffBody:
      'Telefonunuzun konum servisini açın, ardından yeniden deneyin.',
    servicesOffBodyAndroid:
      'Telefonunuzun konumu kapalı. Aşağıdaki düğmeye dokunun ve açılan pencerede onaylayın.',
    servicesOffAction: 'Konumu Aç',
    unavailableTitle: 'Konum başlatılamadı',
    unavailableBody:
      'Telefon konum vermeye başlamadı. Yeniden deneyin; düzelmezse uygulamayı kapatıp yeniden açın.',
    coarseOnlyTitle: 'Hassas konum gerekli',
    coarseOnlyBody:
      'Uygulamaya yalnızca yaklaşık konum izni verilmiş. Ölçüm için Ayarlar’da bu uygulamanın konum izninde hassas (tam) konumu açın.',
    openDetail: 'Detayı Aç',
    dismissPreview: 'Önizlemeyi kapat',
    emptyAreas: 'Henüz kayıtlı alan yok',
  },

  newMeasurement: {
    title: 'Yeni Ölçüm',
    nameLabel: 'Alan adı',
    namePlaceholder: 'Örn. Kuzey Otopark',
    nameRequired: 'Alan adı zorunludur.',
    nameTooLong: 'Alan adı en çok 80 karakter olabilir.',
    /** Empty name box: the area is called this, followed by a number. */
    autoNamePrefix: 'Alan',
    nameHint: (autoName: string) => `Boş bırakırsanız “${autoName}” adı verilir.`,

    idLabel: 'Alan ID’si',
    idPlaceholder: 'Örn. 6000',
    idHint: 'Boş bırakılamaz.',
    idRequired: 'Ölçüme başlamak için alan ID’sini yazın.',
    duplicateIdTitle: 'Bu ID daha önce kullanıldı',
    duplicateIdBody: (id: string, areaName: string) =>
      `“${id}” ID’si kayıtlı “${areaName}” alanında da var. Aynı alanı yeniden ölçüyorsanız devam edebilirsiniz.`,
    duplicateIdConfirm: 'Devam Et',

    modeSection: 'Ölçmeye başlamak için bir mod seçin',
    quadTitle: 'Dörtgen',
    quadDescription: '4 köşe işaretleyin. Hızlı ölçüm.',
    freeTitle: 'Serbest',
    freeDescription: 'Sınır boyunca yürüyün, başlangıca dönün. Daha doğru alan.',
    startHint: 'Ölçümü bu modla başlatır',

    draftExistsTitle: 'Yarım kalan ölçüm var',
    draftExistsBody:
      'Yeni ölçüme başlamak yarım kalan ölçümü silecek. Devam etmek istiyor musunuz?',
    draftExistsConfirm: 'Yeni Ölçüm Başlat',
  },

  measure: {
    close: 'Ölçümü kapat',
    exitTitle: 'Ölçümden çıkılsın mı?',
    exitBody:
      'Ölçüm kaydedilir ve haritaya dönersiniz. Daha sonra kaldığınız yerden devam edebilirsiniz.',
    exitConfirm: 'Çık',
    exitKeep: 'Ölçüme Dön',

    start: 'Başlat',
    /** The main button while a point is being sampled. */
    capturing: 'Kaydediliyor…',
    /** The progress ring's caption: seconds sampled so far. */
    captureSeconds: (seconds: number) => `${seconds} sn`,
    /** Samples a point again after its fix did not settle. */
    retryCapture: 'Yeniden Ölç',

    /** The button names the corner it records: "İkinci Köşeyi Kaydet". */
    saveCorner: (position: number) => `${cornerOrdinal(position)} Köşeyi Kaydet`,
    undoCorner: 'Son Köşeyi Geri Al',
    cancelMeasurement: 'Ölçümü iptal et',

    closeArea: 'Alanı Kapat',
    /** Free mode: closes from where the surveyor stands when the start is out of reach. */
    closeStraight: 'Düz Çizgiyle Kapat',
    closeStraightTitle: 'Arası düz çizgiyle kapatılsın mı?',
    closeStraightBody: (metres: string) =>
      `Bulunduğunuz yer ile başlangıç arasındaki ${metres} m düz çizgiyle birleştirilir. Bu kısım yürünmediği için gerçek sınırdan sapabilir.`,
    pause: 'Duraklat',
    resume: 'Devam Et',
    cancelMeasurementLong: 'Ölçümü İptal Et',
    mockBadge: 'Sahte konum',

    reviewTitle: 'Ölçümü kontrol edin',
    save: 'Kaydet',
    saving: 'Kaydediliyor…',
    editPoints: 'Noktaları Düzelt',
    editPointsOn: 'Düzeltmeyi Bitir',
    remeasureLast: 'Son Köşeyi Yeniden Ölç',

    /** Quad mode: keeps the finished area and starts the next one of the region. */
    addPart: 'Alan Ekle',
    addPartAnyway: 'Yine de Alan Ekle',
    /** Shown instead of undo while the added area has no corner yet. */
    cancelAddPart: 'Alan Eklemekten Vazgeç',
    /** Kaydet for a region of several areas, saved as one record. */
    saveTogether: 'Birlikte Kaydet',

    /** Names the side buttons as a group, for screen readers. */
    sideLabel: 'Taraf',
    sides: SIDE_LABELS,

    cannotSave: 'Bu ölçüm kaydedilemez',
    warningsTitle: 'Dikkat edilmesi gerekenler',
    saveAnyway: 'Yine de Kaydet',
    savedTitle: 'Alan kaydedildi',
    saveFailedTitle: 'Kaydedilemedi',
    saveFailedBody:
      'Ölçümünüz kaybolmadı, telefonda duruyor. Kaydet’e yeniden dokunun.',

    lowAccuracyPoints: (count: number) =>
      `${count} noktanın hassasiyeti düşük.`,
  },

  /**
   * The yellow guide card. Every instruction lives here, not on the buttons,
   * and a sentence that sends the surveyor to a button uses that button's
   * exact label (guide-test checks this).
   */
  guide: {
    accessibilityLabel: 'Yönerge',

    searching: 'Konum aranıyor. Gökyüzünü gören açık bir yerde bekleyin.',
    slowOffline:
      'Konum hâlâ aranıyor. İnternet yokken bu birkaç dakika sürebilir. Uygulamayı kapatmayın.',
    slowOnline: 'Konum hâlâ aranıyor. Binalardan ve ağaçlardan uzaklaşın.',
    weakSignal: 'Konum şu an zayıf. Açık alana çıkıp birkaç saniye bekleyin.',
    captureFailed:
      'Konum alınamadı. Açık bir yerde birkaç saniye bekleyip butona yeniden basın.',

    /** Before measuring starts: the map is what the surveyor will miss. */
    offlineBefore:
      'İnternet yok. Harita görüntüsü gelmeyebilir, ölçüm normal çalışır.',
    /** While measuring: a small reassuring line under the instruction. */
    offlineDuring: 'İnternet yok · ölçüm etkilenmez',

    quadReady: 'Ölçüme başlamak için Başlat’a basın.',
    quadFirstCorner:
      'Henüz nokta kaydedilmedi. İlk köşeye gidin, orada durup butona basın.',
    quadNextCorner: (saved: number) =>
      `${saved}. köşe kaydedildi. ${cornerOrdinal(saved + 1)} köşeye gidin.`,
    cornerSampling: (seconds: number) =>
      `Köşe kaydediliyor, en az ${seconds} saniye sürer. Telefonu sabit tutun, yürümeyin.`,
    settling:
      'Konum henüz oturmadı. Telefonu sabit tutmaya devam edin, birkaç saniye daha sürebilir.',
    notSettled: (seconds: number) =>
      `Konum ${seconds} saniyede oturmadı. Açık bir yerde Yeniden Ölç’e basın ya da bu haliyle saklamak için Yine de Kaydet’e basın.`,
    cornerRemoved:
      'Son kaydedilen köşe silindi. O köşeye gidin, orada durup butona basın.',
    quadDone:
      '1. alan tamamlandı. Şekli kontrol edin. Bu bölgeye başka alan eklemek için Alan Ekle’ye, bittiyse Kaydet’e basın.',
    /** Review with earlier areas: `count` includes the one just finished. */
    regionDone: (count: number) =>
      `${count} alan haritada gösteriliyor. Tek bölge olarak kaydetmek için Birlikte Kaydet’e, bir alan daha eklemek için Alan Ekle’ye basın.`,
    /** After Alan Ekle: `finished` areas are done, the next has no corner yet. */
    nextPartFirstCorner: (finished: number) =>
      `${finished}. alan tamamlandı. ${finished + 1}. alanın ilk köşesine gidin, orada durup butona basın.`,
    /** Review before the side is picked; `ordinal` is the area just finished. */
    quadSideNeeded: (ordinal: number) =>
      `${ordinal}. alan tamamlandı. Önce bu alanın tarafını seçin: ${SIDE_CHOICES}.`,
    /** `save` is the save button's label: Kaydet, or Birlikte Kaydet. */
    reordered: (save: string) =>
      `Köşeler çapraz işaretlendiği için sırası düzeltildi. Şekli kontrol edin, doğruysa ${save}’e basın.`,

    freeReady:
      'Alanın sınırında bir noktada durun ve Başlat’a basın. Bitirmek için bu noktaya geri döneceksiniz.',
    /** After Alan Ekle in free mode: `finished` areas are done. */
    nextPartStart: (finished: number) =>
      `${finished}. alan tamamlandı. ${finished + 1}. alanın sınırında bir noktada durun ve Başlat’a basın. Bitirmek için bu noktaya geri döneceksiniz.`,
    startSampling: (seconds: number) =>
      `Başlangıç noktası kaydediliyor, en az ${seconds} saniye sürer. Telefonu sabit tutun, yürümeyin.`,
    /** `seconds`: how long standing still at a corner takes to mark it. */
    walkBoundary: (seconds: number) =>
      `Sınır boyunca yürüyün. Her köşede telefon titreyene kadar, yaklaşık ${seconds} saniye durun.`,
    walkBack: (metres: string) =>
      `Sınır boyunca yürüyüp başlangıca dönün, köşelerde telefon titreyene kadar durun. Başlangıca ${metres} m kaldı.`,
    cornerAdded: 'Köşe kaydedildi. Sınır boyunca yürümeye devam edin.',
    /** After a trip out of the app, which stops location on the phone. */
    trackGap:
      'Uygulamadan çıktığınız sürede yol kaydedilmedi. Kaldığınız yere dönüp devam edin.',
    /** While walking: weak readings are skipped, so the trail gets gaps. */
    weakWalking: 'Konum zayıf, yavaşlayın.',
    closeReady: 'Başlangıca döndünüz. Alanı Kapat’a basın.',
    paused:
      'Ölçüm duraklatıldı, iz kaydedilmiyor. Sürdürmek için Devam Et’e basın.',
    freeDone:
      'Alan kapatıldı. Haritada şekli kontrol edin. Bu bölgeye başka alan eklemek için Alan Ekle’ye, bittiyse Kaydet’e basın.',
    /** Review before the side is picked. */
    freeSideNeeded: `Alan kapatıldı. Önce alanın tarafını seçin: ${SIDE_CHOICES}.`,

    editing:
      'Yanlış duran noktayı basılı tutup doğru yere sürükleyin. Bitince Düzeltmeyi Bitir’e basın.',
    cannotSave: (reason: string) =>
      `Bu haliyle kaydedilemez. ${reason} Noktaları Düzelt ile düzeltebilirsiniz.`,
  },

  areas: {
    title: 'Kayıtlı Alanlar',
    summary: (count: number) => `${count} alan`,
    searchPlaceholder: 'Alan adı ara',
    searchLabel: 'Alan ara',
    sortLabel: 'Sıralama',
    sortRecent: 'Son kaydedilen',
    sortName: 'Ad',

    empty: 'Henüz kayıtlı alan yok',
    emptyBody:
      'Haritaya dönüp Yeni Ölçüm’e dokunarak ilk alanınızı ölçebilirsiniz.',
    emptyAction: 'Haritaya Dön',
    noResults: 'Aramanıza uyan alan yok',
    noResultsBody: 'Farklı bir ad deneyin.',
    clearSearch: 'Aramayı temizle',

    selectionCount: (count: number) => `${count} alan seçildi`,
    selectAll: 'Tümünü Seç',
    cancelSelection: 'Seçimi bırak',
    deleteSelected: 'Sil',
    deleteConfirmTitle: (count: number) =>
      count === 1 ? 'Alan silinsin mi?' : `${count} alan silinsin mi?`,
    deleteConfirmBody:
      'Silinen alanlar geri getirilemez. Önce dışa aktarmak isteyebilirsiniz.',
    longPressHint: 'Seçmek için bir alana uzun basın.',
  },

  detail: {
    title: 'Alan Detayı',
    trackMissing:
      'Bu alan, yürünen izin saklanmadığı eski bir sürümle ölçüldü.',

    pointsTitle: 'Noktalar',
    partTitle: (index: number) => `${index}. alan`,
    copyHint: 'Koordinatı kopyalamak için uzun basın',
    copied: 'Koordinat kopyalandı',
    originalPosition: 'GPS konumu',

    editInfo: 'Adı Değiştir',
    editPoints: 'Noktaları Düzelt',
    editPointsOn: 'Düzeltmeyi Bitir',
    editPointsHint: 'Bir noktayı basılı tutup doğru yere sürükleyin.',
    delete: 'Alanı Sil',
    deleteConfirmTitle: 'Alan silinsin mi?',
    deleteConfirmBody: 'Bu alan kalıcı olarak silinir ve geri getirilemez.',

    notFoundTitle: 'Alan bulunamadı',
    notFoundBody: 'Bu alan silinmiş olabilir.',
    backToList: 'Listeye Dön',

    export: 'GeoJSON Dışa Aktar',
  },

  export: {
    title: 'Dışa Aktarma',
    subtitleSingle: 'Tek alan',
    subtitleMany: (count: number) => `${count} alan`,

    exportAll: 'Tümünü Dışa Aktar',
    exportSelected: 'Dışa Aktar',

    summaryTitle: 'Dosya',
    /** Several areas selected: one file each. */
    summaryTitleMany: 'Dosyalar',
    summaryFileName: 'Dosya adı',
    summaryFileCount: 'Dosya sayısı',
    /** Polygons written: one per measured area of a region. */
    summaryAreas: 'Alan',
    summaryPoints: 'Nokta',
    summarySize: 'Boyut',

    building: 'Dosya hazırlanıyor…',
    preview: 'Önizleme',
    previewTruncated: (shown: string, total: string) =>
      `İlk ${shown} karakter gösteriliyor, dosyanın tamamı ${total} karakter. Kopyalama, indirme ve paylaşma dosyanın tamamını kullanır.`,

    download: 'İndir',
    downloadMany: (count: number) => `${count} Dosyayı İndir`,
    downloaded: (count: number) =>
      count === 1 ? 'Dosya kaydedildi' : `${count} dosya kaydedildi`,
    downloadFailed: 'Dosya kaydedilemedi. Lütfen yeniden deneyin.',
    share: 'Dosya Olarak Paylaş',
    shareTitle: 'GeoJSON dosyasını paylaş',
    copy: 'Panoya Kopyala',
    copied: 'GeoJSON panoya kopyalandı',
    /** Several areas selected: sharing and copying take a single file. */
    singleOnly:
      'Paylaşma ve kopyalama tek alan için çalışır: alanı listeden açıp GeoJSON Dışa Aktar’a basın.',

    shareUnavailable:
      'Bu cihazda paylaşım penceresi açılamıyor. Panoya kopyalayıp bir uygulamaya yapıştırabilirsiniz.',
    shareFailed: 'Dosya paylaşılamadı. Lütfen yeniden deneyin.',
    copyFailed: 'Panoya kopyalanamadı. Lütfen yeniden deneyin.',

    emptyTitle: 'Dışa aktarılacak alan yok',
    emptyBody:
      'Seçtiğiniz alanlar silinmiş olabilir. Listeye dönüp yeniden seçin.',
    emptyAction: 'Listeye Dön',

    problemsTitle: 'Dosyada beklenmeyen bir şey var',
    problemsBody:
      'Dosya yine de paylaşılabilir, ancak açmadan önce bu satırları kontrol edin.',
    problemsMore: (count: number) => `…ve ${count} sorun daha`,

    skippedTitle: (count: number) =>
      count === 1
        ? 'Dosyaya yazılamayan alan'
        : `Dosyaya yazılamayan ${count} alan`,
    skippedBody:
      'Yeni biçimde her dosyada alan ID’si ve her alanın tarafı bulunur. Uygulama bunları sormaya başlamadan önce ölçülen alanlar dosyaya yazılamaz.',
    skippedReason: {
      noAreaId: 'alan ID’si yok',
      noSide: 'tarafı seçilmemiş',
      noShape: 'dosyaya yazılacak şekli yok',
    },
    skippedMore: (count: number) => `…ve ${count} alan daha`,

    hint: 'Dosya QGIS’te veya geojson.io’da açılır.',
  },

  editInfo: {
    title: 'Adı Değiştir',
    save: 'Kaydet',
  },

  pointRole: {
    corner: 'Köşe',
    start: 'Başlangıç',
    /** Only in free-mode areas measured before corners were marked by stopping. */
    pin: 'Pin',
    track: 'İz',
  },

  validation: {
    tooFewPoints: 'En az 3 nokta gerekli.',
    selfIntersecting: 'Kenarlar birbirini kesiyor.',
    areaTooSmall: 'Alan 1 m²’den küçük.',
    cornersTooClose: 'İki köşe arası 1 m’den az.',
    veryThinShape: 'Şekil çok ince; noktalar neredeyse tek çizgide.',
    lowAccuracyPoints: 'Hassasiyeti düşük nokta var.',
    areaVeryLarge: 'Alan 1 km²’den büyük.',
  },

  closure: {
    tooCloseToStart: (metres: number) =>
      `Başlangıçtan en az ${metres} m uzaklaşmanız gerekiyor.`,
    notWalkedEnough: (metres: number) => `En az ${metres} m yürümeniz gerekiyor.`,
    notBackAtStart: 'Alanı kapatmak için başlangıç noktasına dönün.',
  },

} as const;

export type Translations = typeof tr;

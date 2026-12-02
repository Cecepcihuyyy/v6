import type { CustomNpcPortraitProfile, DialogueSceneData, DistrictId } from '../types/game';

export interface AmbientNpcSpec3D {
  id: string;
  location: 'outdoor' | string; // 'outdoor' or buildingId
  district: DistrictId;
  profile: CustomNpcPortraitProfile;
  /** Waypoints in world meters (for outdoor) or room-local meters (for indoor) */
  waypoints: Array<{ x: number; z: number }>;
  speed: number;
  idlePauseSec: number;
  dialogueLines: [string, string];
  playerReply: string;
}

export const AMBIENT_NPCS_3D: AmbientNpcSpec3D[] = [
  // ---------------------------------------------------------
  // NEW LANDMARK RESIDENTS (costumes follow Abbasiyah_NPC_Catalog.json)
  // ---------------------------------------------------------
  {
    id: 'tabib_bimaristan_depan',
    location: 'outdoor',
    district: 'kota_baghdad',
    profile: {
      name: 'Tabib Bimaristan',
      role: 'Tabib Rumah Sakit Baghdad',
      primaryColor: '#14532D',
      accentColor: '#F5EFE6',
      turbanColor: '#F3EAD8',
      skinTone: '#C8956E',
      hasBeard: true,
    },
    waypoints: [
      { x: -27.0, z: -15.4 },
      { x: -21.6, z: -15.4 },
    ],
    speed: 1.2,
    idlePauseSec: 2.6,
    dialogueLines: [
      'Inilah Bimaristan, rumah sakit di Baghdad. Pasien dirawat oleh tabib terlatih, dan para calon tabib belajar langsung di sini sebelum diizinkan praktik.',
      'Di era Abbasiyah, ilmu kedokteran berkembang pesat berkat penerjemahan karya Yunani dan penelitian para tabib seperti Ar-Razi.',
    ],
    playerReply: 'Wah, rumah sakit sudah ada sejak abad pertengahan! Terima kasih penjelasannya, Tabib.',
  },
  {
    id: 'astronom_observatorium',
    location: 'outdoor',
    district: 'baitul_hikmah',
    profile: {
      name: 'Astronom Rasyid',
      role: 'Pengamat Bintang Baitul Hikmah',
      primaryColor: '#1E3A5F',
      accentColor: '#D4A853',
      turbanColor: '#E5DCC8',
      skinTone: '#D4A37D',
      hasBeard: true,
    },
    waypoints: [
      { x: 36.6, z: -15.4 },
      { x: 36.6, z: -11.6 },
    ],
    speed: 1.1,
    idlePauseSec: 3.0,
    dialogueLines: [
      'Kubah itu observatorium. Para ilmuwan Baitul Hikmah memakai astrolab untuk mengukur posisi bintang, menentukan arah kiblat, dan menyusun kalender.',
      'Pada masa Khalifah Al-Ma\u2019mun, para astronom bahkan mengukur keliling bumi dengan hasil yang sangat mendekati nilai modern!',
    ],
    playerReply: 'Keren! Jadi astrolab di kelasku mirip dengan alat para astronom Baghdad.',
  },
  {
    id: 'imam_masjid_jami',
    location: 'outdoor',
    district: 'kota_baghdad',
    profile: {
      name: 'Syekh Abdullah',
      role: 'Imam Masjid Jami\u2019 Baghdad',
      primaryColor: '#F3EAD8',
      accentColor: '#14B8A6',
      turbanColor: '#FFFFFF',
      skinTone: '#C8956E',
      hasBeard: true,
    },
    waypoints: [
      { x: -30.0, z: 17.2 },
      { x: -24.6, z: 17.2 },
    ],
    speed: 1.1,
    idlePauseSec: 2.8,
    dialogueLines: [
      'Masjid Jami\u2019 bukan hanya tempat salat berjamaah. Di serambinya digelar halaqah ilmu, pengajian tafsir, hadis, fikih, dan bahasa Arab.',
      'Dari masjid-masjid seperti inilah tradisi belajar Islam tumbuh, hingga melahirkan madrasah dan perpustakaan besar.',
    ],
    playerReply: 'Jadi masjid juga berfungsi sebagai pusat pendidikan ya. Terima kasih, Syekh!',
  },
  // ---------------------------------------------------------
  // OUTDOOR LIVING BAGHDAD CITIZENS, GUARDS, COURIERS & STUDENTS
  // ---------------------------------------------------------
  {
    id: 'guard_istana_west',
    location: 'outdoor',
    district: 'istana_khalifah',
    profile: {
      name: 'Pengawal Istana Tariq',
      role: 'Penjaga Gerbang Istana Khalifah',
      primaryColor: '#4A1D24',
      accentColor: '#EAB308',
      turbanColor: '#F3EAD8',
      skinTone: '#CCA07A',
      hasBeard: true,
    },
    waypoints: [
      { x: -7.5, z: -23.5 },
      { x: -2.2, z: -23.5 },
    ],
    speed: 1.45,
    idlePauseSec: 2.2,
    dialogueLines: [
      'Selamat datang di pelataran Istana Khalifah! Keamanan Kota Bundar dijaga ketat oleh empat gerbang utama yang mengarah ke empat penjuru mata angin.',
      'Kamu bisa masuk melalui pintu utama Istana di belakangku untuk melihat Ruang Singgasana dan Lembaga Diwan!',
    ],
    playerReply: 'Terima kasih, Pak Pengawal! Arsitektur dan tata kota Baghdad benar-benar rapi.',
  },
  {
    id: 'guard_istana_east',
    location: 'outdoor',
    district: 'istana_khalifah',
    profile: {
      name: 'Pengawal Istana Mansur',
      role: 'Pasukan Pengawal Baghdad',
      primaryColor: '#4A1D24',
      accentColor: '#EAB308',
      turbanColor: '#E5DCC8',
      skinTone: '#D4A37D',
      hasBeard: true,
    },
    waypoints: [
      { x: 7.5, z: -23.5 },
      { x: 2.4, z: -23.5 },
    ],
    speed: 1.45,
    idlePauseSec: 2.4,
    dialogueLines: [
      'Di dalam Istana Khalifah, lembaga administrasi negara seperti Diwan al-Kharaj (pajak) dan Diwan al-Barid (pos negara) bekerja melayani wilayah Abbasiyah yang luas.',
      'Silakan dekati pintu istana yang berpendar cahaya jika ingin meninjau ruang dalamnya.',
    ],
    playerReply: 'Siap! Aku ingin melihat langsung suasana di dalam Ruang Singgasana.',
  },
  {
    id: 'courier_barid',
    location: 'outdoor',
    district: 'kota_baghdad',
    profile: {
      name: 'Kurir Pos Al-Barid',
      role: 'Utusan Lembaga Pos Negara',
      primaryColor: '#1E4E68',
      accentColor: '#F59E0B',
      turbanColor: '#FAF5E8',
      skinTone: '#D6A682',
      hasBeard: false,
    },
    waypoints: [
      { x: -2.2, z: -13.5 },
      { x: -2.2, z: -1.5 },
      { x: -2.2, z: 7.2 },
      { x: -2.2, z: -1.5 },
    ],
    speed: 2.25,
    idlePauseSec: 1.2,
    dialogueLines: [
      'Permisi, aku sedang mengantar surat resmi Dewan Pos (Diwan al-Barid)! Sistem pos Abbasiyah menghubungkan Baghdad dengan Damaskus, Kairo, hingga Khurasan.',
      'Setiap stasiun pos menyediakan kuda pengganti agar kabar pemerintahan dan laporan wilayah tiba dengan cepat!',
    ],
    playerReply: 'Hebat! Sistem komunikasi jarak jauh ternyata sudah sangat terorganisir saat itu.',
  },
  {
    id: 'townsperson_fountain_w',
    location: 'outdoor',
    district: 'kota_baghdad',
    profile: {
      name: 'Layla Al-Baghdadiyah',
      role: 'Warga Kota Bundar Baghdad',
      primaryColor: '#0F766E',
      accentColor: '#FDE68A',
      turbanColor: '#FAF5E8',
      skinTone: '#E0B28E',
      hasBeard: false,
      isFemale: true,
    },
    waypoints: [
      { x: -5.2, z: 4.4 },
      { x: -5.2, z: -0.6 },
    ],
    speed: 1.35,
    idlePauseSec: 2.5,
    dialogueLines: [
      'Air mancur batu dan kanal air bersih dari Sungai Tigris membuat halaman Alun-Alun Baghdad terasa sejuk.',
      'Di sisi barat daya sana juga ada rumah warga yang kini menjadi Sanggar Kaligrafi—kamu boleh masuk berkunjung!',
    ],
    playerReply: 'Suasananya damai sekali, Bu Layla! Aku pasti akan mampir ke sanggar itu.',
  },
  {
    id: 'townsperson_fountain_e',
    location: 'outdoor',
    district: 'kota_baghdad',
    profile: {
      name: 'Umar Penjilid Kertas',
      role: 'Pengrajin Kertas & Kitab',
      primaryColor: '#6D4C3D',
      accentColor: '#D4A853',
      turbanColor: '#EFE8D8',
      skinTone: '#CCA07A',
      hasBeard: true,
    },
    waypoints: [
      { x: 5.2, z: 4.4 },
      { x: 5.2, z: -0.8 },
    ],
    speed: 1.35,
    idlePauseSec: 2.3,
    dialogueLines: [
      'Tahukah kamu? Sejak teknologi pembuatan kertas menyebar melalui Samarkand ke Baghdad pada abad ke-8 M, harga kitab menjadi jauh lebih terjangkau!',
      'Di Jalan Tukang Kertas, ratusan toko menjual salinan karya ilmiah Baitul Hikmah setiap harinya.',
    ],
    playerReply: 'Pantas saja ilmu pengetahuan berkembang pesat, karena kertas dan buku mudah diproduksi!',
  },
  {
    id: 'shopper_pasar_1',
    location: 'outdoor',
    district: 'pasar_baghdad',
    profile: {
      name: 'Khadijah Pembeli Rempah',
      role: 'Warga di Pasar Baghdad',
      primaryColor: '#7C2D12',
      accentColor: '#FBBF24',
      turbanColor: '#F5EFE6',
      skinTone: '#D9A982',
      hasBeard: false,
      isFemale: true,
    },
    waypoints: [
      { x: -38.5, z: -6.8 },
      { x: -29.0, z: -6.8 },
    ],
    speed: 1.5,
    idlePauseSec: 2.0,
    dialogueLines: [
      'Aroma cengkih, pala, dan kayu manis dari Nusantara serta India selalu memenuhi kios-kios Pasar Baghdad!',
      'Jika ingin melihat gulungan kain sutra dan peti barang kafilah, masuklah ke Rumah Singgah Kafilah di ujung utara pasar.',
    ],
    playerReply: 'Pasar Baghdad benar-benar menjadi pertemuan dagang dari timur hingga barat!',
  },
  {
    id: 'shopper_pasar_2',
    location: 'outdoor',
    district: 'pasar_baghdad',
    profile: {
      name: 'Muhtasib Bilal',
      role: 'Pengawas Kejujuran Pasar',
      primaryColor: '#374151',
      accentColor: '#14B8A6',
      turbanColor: '#F3EAD8',
      skinTone: '#C89B74',
      hasBeard: true,
    },
    waypoints: [
      { x: -33.8, z: -10.0 },
      { x: -33.8, z: 2.0 },
    ],
    speed: 1.55,
    idlePauseSec: 1.8,
    dialogueLines: [
      'Sebagai Muhtasib, tugasku memeriksa ketepatan timbangan pedagang dan kebersihan lorong pasar agar pembeli tidak dirugikan.',
      'Kejujuran dalam bermuamalah adalah pilar penting kejayaan ekonomi Islam masa Abbasiyah.',
    ],
    playerReply: 'Peran pengawasan seperti Muhtasib membuat perdagangan berjalan adil dan tertib!',
  },
  {
    id: 'student_baitul_hikmah',
    location: 'outdoor',
    district: 'baitul_hikmah',
    profile: {
      name: 'Pelajar Muda Hasan',
      role: 'Mahasiswa Riset Baitul Hikmah',
      primaryColor: '#1E3A5F',
      accentColor: '#5EEAD4',
      turbanColor: '#EDE6D6',
      skinTone: '#D8AD88',
      hasBeard: false,
    },
    waypoints: [
      { x: 24.0, z: -6.0 },
      { x: 32.5, z: -6.0 },
      { x: 32.5, z: -14.0 },
      { x: 32.5, z: -6.0 },
    ],
    speed: 1.7,
    idlePauseSec: 1.6,
    dialogueLines: [
      'Aku baru saja meminjam salinan risalah astronomi di dalam gedung utama Baitul Hikmah!',
      'Jangan lupa masuk ke dalam Baitul Hikmah di sebelah utara lapangan ini—rak naskah dan meja astrolabnya lengkap sekali.',
    ],
    playerReply: 'Aku pasti masuk ke perpustakaan Baitul Hikmah untuk mempelajarinya langsung!',
  },
  {
    id: 'student_madrasah_walk',
    location: 'outdoor',
    district: 'pusat_pendidikan',
    profile: {
      name: 'Santri Amina',
      role: 'Pelajar Madrasah Nizamiyah',
      primaryColor: '#312E81',
      accentColor: '#FDE68A',
      turbanColor: '#FAF5E8',
      skinTone: '#E0B28E',
      hasBeard: false,
      isFemale: true,
    },
    waypoints: [
      { x: 23.0, z: 16.5 },
      { x: 29.0, z: 22.5 },
    ],
    speed: 1.6,
    idlePauseSec: 2.0,
    dialogueLines: [
      'Di sebelah selatan lapangan pendidikan ini berdiri gedung Madrasah Nizamiyah tempat kami mengikuti halaqah ilmu bersama para guru.',
      'Masuklah melalui pintu utara gedung madrasah jika kamu ingin melihat meja belajar rehal dan mimbarnya!',
    ],
    playerReply: 'Semangat belajar para santri di Baghdad benar-benar menginspirasi!',
  },
  {
    id: 'boatman_tigris',
    location: 'outdoor',
    district: 'kota_baghdad',
    profile: {
      name: 'Nakhoda Salman',
      role: 'Pelaut Sungai Tigris',
      primaryColor: '#155E75',
      accentColor: '#D4A853',
      turbanColor: '#E7DEC8',
      skinTone: '#C99670',
      hasBeard: true,
    },
    waypoints: [
      { x: -34.2, z: 17.5 },
      { x: -34.2, z: 25.5 },
    ],
    speed: 1.3,
    idlePauseSec: 2.6,
    dialogueLines: [
      'Perahu layar segitiga (dhow) itu baru merapat dari pelabuhan Basrah membawa muatan mutiara Teluk dan rempah!',
      'Sungai Tigris adalah urat nadi transportasi air yang menghubungkan Baghdad dengan perdagangan samudra.',
    ],
    playerReply: 'Pemandangan Sungai Tigris dan perahu layarnya indah sekali, Tuan Nakhoda!',
  },

  // ---------------------------------------------------------
  // INDOOR LIVING NPCs (Inside Enterable Buildings)
  // ---------------------------------------------------------
  {
    id: 'indoor_istana_katib',
    location: 'istana_main_hall',
    district: 'istana_khalifah',
    profile: {
      name: 'Katib Diwan Al-Harith',
      role: 'Sekretaris Administrasi Istana',
      primaryColor: '#5B1A2B',
      accentColor: '#FBBF24',
      turbanColor: '#FAF5E8',
      skinTone: '#D4A37D',
      hasBeard: true,
    },
    waypoints: [
      { x: -3.2, z: -0.6 },
      { x: -3.2, z: 1.6 },
    ],
    speed: 1.15,
    idlePauseSec: 2.5,
    dialogueLines: [
      'Selamat datang di Ruang Singgasana & Diwan Istana Khalifah! Di meja sebelah sini kami mencatat surat-surat kenegaraan dari seluruh provinsi.',
      'Pada masa Khalifah Al-Mansur hingga Harun ar-Rasyid, penataan birokrasi kementerian (Wazir) dan lembaga Diwan membuat negara stabil dan makmur.',
    ],
    playerReply: 'Menakjubkan bisa menyaksikan langsung ruang kerja pemerintahan Abbasiyah!',
  },
  {
    id: 'indoor_istana_guard',
    location: 'istana_main_hall',
    district: 'istana_khalifah',
    profile: {
      name: 'Hajib Penjaga Singgasana',
      role: 'Pengawal Dalam Istana',
      primaryColor: '#1E293B',
      accentColor: '#EAB308',
      turbanColor: '#F3EAD8',
      skinTone: '#CCA07A',
      hasBeard: true,
    },
    waypoints: [
      { x: 3.4, z: -2.2 },
      { x: 3.4, z: -0.4 },
    ],
    speed: 1.1,
    idlePauseSec: 2.8,
    dialogueLines: [
      'Di singgasana berkanopi emas itu para khalifah menerima delegasi utusan dari Bizantium, Tiongkok, hingga Andalusia.',
      'Kewibawaan ilmu pengetahuan dan diplomasi menjadi wajah utama kepemimpinan Baghdad.',
    ],
    playerReply: 'Suasana ruang singgasana ini terasa sangat megah dan berwibawa!',
  },
  {
    id: 'indoor_bh_translator',
    location: 'baitul_hikmah_hall',
    district: 'baitul_hikmah',
    profile: {
      name: 'Hunain Penerjemah Naskah',
      role: 'Kepala Tim Penerjemah Baitul Hikmah',
      primaryColor: '#134E4A',
      accentColor: '#F59E0B',
      turbanColor: '#F3EAD8',
      skinTone: '#D8AD88',
      hasBeard: true,
    },
    waypoints: [
      { x: -3.0, z: 0.4 },
      { x: -0.8, z: 0.4 },
    ],
    speed: 1.1,
    idlePauseSec: 2.5,
    dialogueLines: [
      'Di Baitul Hikmah ini kami menerjemahkan karya filsafat, kedokteran, dan matematika Yunani, Persia, dan India ke dalam bahasa Arab dengan cermat.',
      'Khalifah Al-Ma’mun bahkan memberi penghargaan emas seberat kitab yang berhasil diterjemahkan dan diteliti secara akurat!',
    ],
    playerReply: 'Penghargaan setinggi itu menunjukkan betapa mulianya kedudukan ilmu di era Abbasiyah!',
  },
  {
    id: 'indoor_bh_astronomer',
    location: 'baitul_hikmah_hall',
    district: 'baitul_hikmah',
    profile: {
      name: 'Asisten Observatorium Nadia',
      role: 'Peneliti Instrumen Astronomi & Kimia',
      primaryColor: '#1E3A5F',
      accentColor: '#5EEAD4',
      turbanColor: '#FAF5E8',
      skinTone: '#E0B28E',
      hasBeard: false,
      isFemale: true,
    },
    waypoints: [
      { x: 3.0, z: -0.6 },
      { x: 3.0, z: 1.4 },
    ],
    speed: 1.15,
    idlePauseSec: 2.4,
    dialogueLines: [
      'Di atas meja kerja sebelah ini terdapat model bola langit kuningan (armillary sphere) serta tabung kaca untuk eksperimen kimia.',
      'Ilmuwan seperti Jabir bin Hayyan dan Al-Farghani membuktikan teori langsung lewat eksperimen dan pengamatan terukur!',
    ],
    playerReply: 'Jadi metode eksperimen ilmiah modern berakar kuat dari ruang riset seperti ini!',
  },
  {
    id: 'indoor_madrasah_santri',
    location: 'madrasah_main',
    district: 'pusat_pendidikan',
    profile: {
      name: 'Santri Senior Yusuf',
      role: 'Peserta Halaqah Madrasah Nizamiyah',
      primaryColor: '#0F4C5C',
      accentColor: '#EAB308',
      turbanColor: '#FAF5E8',
      skinTone: '#D4A37D',
      hasBeard: false,
    },
    waypoints: [
      { x: -2.8, z: 0.6 },
      { x: 2.8, z: 0.6 },
    ],
    speed: 1.2,
    idlePauseSec: 2.4,
    dialogueLines: [
      'Di Madrasah Nizamiyah ini, para guru duduk di mimbar sementara murid-murid mencatat pelajaran fikih, bahasa, dan sejarah di meja rehal.',
      'Siswa dari berbagai negeri mendapatkan beasiswa asrama dan kitab sehingga pendidikan terbuka luas.',
    ],
    playerReply: 'Suasana ruang belajarnya tenang dan penuh semangat menuntut ilmu!',
  },
  {
    id: 'indoor_pasar_innkeeper',
    location: 'pasar_north_inn',
    district: 'pasar_baghdad',
    profile: {
      name: 'Kepala Kafilah Tariq Al-Basri',
      role: 'Pengurus Rumah Singgah Kafilah',
      primaryColor: '#7C2D12',
      accentColor: '#F59E0B',
      turbanColor: '#FDE68A',
      skinTone: '#C99670',
      hasBeard: true,
    },
    waypoints: [
      { x: -2.2, z: 1.55 },
      { x: 2.0, z: 1.55 },
    ],
    speed: 1.15,
    idlePauseSec: 2.6,
    dialogueLines: [
      'Selamat berteduh di Rumah Singgah Kafilah! Di gudang ini kami menyimpan gulungan sutra Tiongkok, karpet Persia, dan minyak zaitun sebelum dijual di pasar.',
      'Perapian hangat di ujung ruang ini selalu menyala menyambut kafilah yang baru menempuh perjalanan jauh.',
    ],
    playerReply: 'Hangat dan rapi sekali tempat persinggahan para pedagang Jalur Sutra ini!',
  },
  {
    id: 'indoor_house_calligrapher',
    location: 'baghdad_house_sw',
    district: 'kota_baghdad',
    profile: {
      name: 'Khattat Ibrahim',
      role: 'Ahli Seni Kaligrafi Islam',
      primaryColor: '#3F4E26',
      accentColor: '#D4A853',
      turbanColor: '#F2ECE1',
      skinTone: '#D2A27A',
      hasBeard: true,
    },
    waypoints: [
      { x: -1.8, z: 1.15 },
      { x: 1.6, z: 1.15 },
    ],
    speed: 1.05,
    idlePauseSec: 2.7,
    dialogueLines: [
      'Selamat datang di sanggar kaligrafiku! Di masa Abbasiyah, tokoh seperti Ibnu Muqlah merumuskan kaidah proporsi huruf kaligrafi gaya Naskhi dan Tsuluts.',
      'Seni tulisan indah itu menghiasi mushaf Al-Qur’an, manuskrip ilmu, hingga gerbang-gerbang istana di Baghdad.',
    ],
    playerReply: 'Karya kaligrafinya indah sekali! Seni dan ilmu pengetahuan benar-benar berpadu harmonis.',
  },
];

export function buildAmbientNpcDialogue(
  spec: AmbientNpcSpec3D,
  playerName: string
): DialogueSceneData {
  return {
    scene_id: `ambient_${spec.id}`,
    title: `${spec.profile.name} · ${spec.profile.role}`,
    background: spec.district,
    leftSpeaker: 'player',
    rightSpeaker: 'al_yaqubi',
    customNpcProfile: spec.profile,
    dialogues: [
      {
        speaker: 'al_yaqubi',
        expression: 'happy',
        isHistoricalReconstruction: true,
        text: `Salam hangat, ${playerName}! ${spec.dialogueLines[0]}`,
      },
      {
        speaker: 'al_yaqubi',
        expression: 'normal',
        isHistoricalReconstruction: true,
        text: spec.dialogueLines[1],
      },
      {
        speaker: 'player',
        expression: 'happy',
        isHistoricalReconstruction: true,
        text: spec.playerReply,
        onCompleteEvent: {
          xpReward: 5,
        },
      },
    ],
  };
}

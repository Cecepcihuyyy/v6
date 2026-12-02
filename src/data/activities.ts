import type { MiniGameActivity } from '../types/game';

export const ACTIVITIES: Record<string, MiniGameActivity> = {
  act_ch1_timeline: {
    id: 'act_ch1_timeline',
    chapter: 1,
    title: 'Kronologi Berdirinya Dinasti Abbasiyah',
    instruction:
      'Susun 4 peristiwa berdirinya Dinasti Abbasiyah dari yang paling awal (Atas) hingga yang paling akhir (Bawah) menggunakan tombol Naik/Turun.',
    type: 'timeline',
    xpReward: 90,
    coinReward: 30,
    timelineItems: [
      {
        id: 'tl_1_dakwah',
        year: 'Awal Abad ke-8 M',
        title: 'Gerakan Dakwah Rahasia Bani Abbas',
        detail:
          'Muhammad bin Ali memulai gerakan dakwah rahasia dari Al-Humaimah menuju Kufah dan Khurasan karena melemahnya Dinasti Umayyah.',
        orderIndex: 0,
      },
      {
        id: 'tl_2_abumuslim',
        year: '747 M / 129 H',
        title: 'Pengibaran Panji Hitam di Khurasan',
        detail:
          'Abu Muslim al-Khurasani menghimpun pasukan dan dukungan luas masyarakat serta golongan Mawali di Khurasan.',
        orderIndex: 1,
      },
      {
        id: 'tl_3_zab',
        year: '750 M / 132 H',
        title: 'Pertempuran Sungai Zab',
        detail:
          'Pasukan Bani Abbas mengalahkan pasukan Khalifah Umayyah terakhir, Marwan II, di tepi Sungai Zab.',
        orderIndex: 2,
      },
      {
        id: 'tl_4_baiat',
        year: '750 M / 132 H',
        title: 'Pembaiatan Abu al-Abbas as-Saffah',
        detail:
          'Abu al-Abbas as-Saffah resmi dibaiat sebagai khalifah pertama Dinasti Abbasiyah di Masjid Agung Kufah.',
        orderIndex: 3,
      },
    ],
  },

  act_ch2_khalifah: {
    id: 'act_ch2_khalifah',
    chapter: 2,
    title: 'Cocokkan Khalifah & Kebijakan Kejayaan',
    instruction:
      'Pasangkan nama khalifah atau tokoh pemerintahan di sebelah kiri dengan kebijakan utamanya di sebelah kanan.',
    type: 'matching',
    xpReward: 100,
    coinReward: 35,
    matchingPairs: [
      {
        id: 'pair_mansur',
        left: 'Abu Ja’far al-Mansur',
        right: 'Membangun Kota Bundar Baghdad (762 M) dan menata birokrasi negara',
        explanation:
          'Al-Mansur membangun Baghdad sebagai Madinah as-Salam dan memperkuat sistem pemerintahan serta pos (Diwan al-Barid).',
      },
      {
        id: 'pair_harun',
        left: 'Harun ar-Rasyid',
        right: 'Membawa puncak kemakmuran ekonomi, rumah sakit (Bimaristan) & Khizanah al-Hikmah',
        explanation:
          'Pada masa Harun ar-Rasyid, Baghdad mencapai kesejahteraan luar biasa dan cikal bakal Baitul Hikmah mulai berkembang.',
      },
      {
        id: 'pair_mamun',
        left: 'Abdullah al-Ma’mun',
        right: 'Mengembangkan Baitul Hikmah menjadi akademi riset & penerjemahan terbesar',
        explanation:
          'Al-Ma’mun mengirim utusan mencari manuskrip ilmiah dan mendirikan observatorium astronomi.',
      },
      {
        id: 'pair_wazir',
        left: 'Sistem Wazir & Diwan',
        right: 'Pembagian tugas kementerian pemerintahan untuk urusan pajak, surat, dan militer',
        explanation:
          'Administrasi Abbasiyah mengadopsi sistem Wazir (perdana menteri) dan departemen (Diwan) agar negara berjalan profesional.',
      },
    ],
  },

  act_ch3_scientists: {
    id: 'act_ch3_scientists',
    chapter: 3,
    title: 'Teka-Teki Ilmuwan Baitul Hikmah',
    instruction:
      'Cocokkan 5 tokoh ilmuwan Muslim masa Dinasti Abbasiyah dengan bidang keilmuan serta kontribusi terkenalnya!',
    type: 'matching',
    xpReward: 130,
    coinReward: 45,
    matchingPairs: [
      {
        id: 'sci_khawarizmi',
        left: 'Al-Khawarizmi',
        right: 'Matematika & Aljabar (Kitab Al-Jabr wa al-Muqabalah)',
        explanation:
          'Al-Khawarizmi dikenal sebagai Bapak Aljabar dan namanya menjadi asal kata Algoritma.',
      },
      {
        id: 'sci_ibnusina',
        left: 'Ibnu Sina',
        right: 'Kedokteran (Al-Qanun fi al-Tibb / The Canon of Medicine)',
        explanation:
          'Ibnu Sina menulis Al-Qanun fi al-Tibb yang menjadi rujukan kedokteran selama berabad-abad.',
      },
      {
        id: 'sci_arrazi',
        left: 'Abu Bakar Ar-Razi',
        right: 'Kedokteran Klinis (Kitab Al-Hawi & pembedaan cacar-campak)',
        explanation:
          'Ar-Razi memelopori diagnosis klinis penyakit cacar dan campak dalam kitab Al-Judari wa al-Hasbah.',
      },
      {
        id: 'sci_alkindi',
        left: 'Al-Kindi',
        right: 'Filsafat Islam (Memadukan akal dan wahyu)',
        explanation:
          'Al-Kindi dikenal sebagai filsuf Muslim pertama dan penulis produktif ratusan risalah ilmu.',
      },
      {
        id: 'sci_farghani',
        left: 'Al-Farghani',
        right: 'Astronomi (Jawami Ilm an-Nujum & Nilometer)',
        explanation:
          'Al-Farghani meneliti ukuran bumi, pergerakan benda langit, dan merancang pengukur air Sungai Nil.',
      },
    ],
  },

  act_ch4_civilization: {
    id: 'act_ch4_civilization',
    chapter: 4,
    title: 'Identifikasi Bukti Kemajuan Peradaban Emas',
    instruction:
      'Klasifikasikan setiap temuan kemajuan Dinasti Abbasiyah ke dalam bidang yang tepat: Pendidikan, Ekonomi, atau Administrasi & Seni.',
    type: 'drag_category',
    xpReward: 110,
    coinReward: 40,
    categories: ['Pendidikan', 'Ekonomi & Dagang', 'Administrasi & Seni'],
    dragItems: [
      {
        id: 'civ_1',
        label: 'Madrasah Nizamiyah dengan beasiswa dan asrama pelajar',
        category: 'Pendidikan',
        explanation:
          'Madrasah Nizamiyah yang didirikan pada masa Abbasiyah menyediakan beasiswa, perpustakaan, dan asrama.',
      },
      {
        id: 'civ_2',
        label: 'Sistem Suftajah (cek/wesel non-tunai) & mata uang Dinar-Dirham',
        category: 'Ekonomi & Dagang',
        explanation:
          'Suftajah memudahkan pedagang Jalur Sutra bertransaksi lintas kota dengan aman tanpa membawa uang koin berat.',
      },
      {
        id: 'civ_3',
        label: 'Kuttab sebagai sekolah dasar membaca Al-Qur’an dan berhitung',
        category: 'Pendidikan',
        explanation:
          'Kuttab menjadi fondasi pendidikan dasar anak-anak di seluruh wilayah kekuasaan Abbasiyah.',
      },
      {
        id: 'civ_4',
        label: 'Diwan al-Kharaj (pajak) dan Diwan al-Barid (pos negara)',
        category: 'Administrasi & Seni',
        explanation:
          'Lembaga Diwan menata administrasi keuangan serta jaringan komunikasi pos resmi kerajaan.',
      },
      {
        id: 'civ_5',
        label: 'Seni kaligrafi Arab, arsitektur kubah bundar, dan kisah Sastra 1001 Malam',
        category: 'Administrasi & Seni',
        explanation:
          'Kesenian Islam berkembang pesat pada arsitektur bangunan, kaligrafi indah, dan karya sastra klasik.',
      },
      {
        id: 'civ_6',
        label: 'Pasar Jalur Sutra Baghdad untuk sutra, kertas, rempah, dan keramik',
        category: 'Ekonomi & Dagang',
        explanation:
          'Letak strategis Baghdad di tepi Sungai Tigris menjadikannya pusat niaga dunia abad pertengahan.',
      },
    ],
  },

  act_ch5_fall: {
    id: 'act_ch5_fall',
    chapter: 5,
    title: 'Analisis Faktor Kemunduran & Jatuhnya Baghdad (1258 M)',
    instruction:
      'Kelompokkan faktor penyebab runtuhnya Dinasti Abbasiyah ke dalam Faktor Internal (dari dalam) atau Faktor Eksternal (dari luar).',
    type: 'cause_effect',
    xpReward: 130,
    coinReward: 50,
    categories: ['Faktor Internal', 'Faktor Eksternal'],
    dragItems: [
      {
        id: 'fall_1',
        label: 'Perebutan kekuasaan antar-elit istana & melemahnya wibawa khalifah',
        category: 'Faktor Internal',
        explanation:
          'Konflik suksesi dan perebutan pengaruh membuat pemerintahan pusat tidak stabil.',
      },
      {
        id: 'fall_2',
        label: 'Serangan pasukan Mongol pimpinan Hulagu Khan pada 1258 M / 656 H',
        category: 'Faktor Eksternal',
        explanation:
          'Invasi Hulagu Khan menghancurkan Baghdad dan Baitul Hikmah pada tahun 1258 M.',
      },
      {
        id: 'fall_3',
        label: 'Dominasi pengawal militer Turki serta dinasti Buwaihi dan Saljuk',
        category: 'Faktor Internal',
        explanation:
          'Banyak khalifah akhir kehilangan kendali nyata karena kekuasaan dipegang panglima militer atau dinasti lokal.',
      },
      {
        id: 'fall_4',
        label: 'Tekanan berkepanjangan akibat Perang Salib di wilayah barat',
        category: 'Faktor Eksternal',
        explanation:
          'Perang Salib menguras sumber daya militer, ekonomi, dan melemahkan solidaritas wilayah Islam.',
      },
      {
        id: 'fall_5',
        label: 'Kemerosotan ekonomi, beban pajak, dan terpecahnya dinasti-dinasti kecil',
        category: 'Faktor Internal',
        explanation:
          'Banyak provinsi melepaskan diri sehingga pemasukan negara dan persatuan melemah.',
      },
    ],
  },
};

import type { DialogueSceneData } from '../types/game';

export const DIALOGUE_SCENES: Record<string, DialogueSceneData> = {
  intro_baghdad: {
    scene_id: 'intro_baghdad',
    title: 'Gerbang Kota Bundar Baghdad',
    background: 'kota_baghdad',
    leftSpeaker: 'player',
    rightSpeaker: 'al_yaqubi',
    dialogues: [
      {
        speaker: 'al_yaqubi',
        expression: 'happy',
        isHistoricalReconstruction: true,
        text: 'Selamat datang, {name}! Di hadapanmu terhampar Kota Bundar Baghdad—Madinah as-Salam, pusat peradaban Dinasti Abbasiyah.',
      },
      {
        speaker: 'player',
        expression: 'surprised',
        isHistoricalReconstruction: true,
        text: 'Luar biasa megah, Guru! Bagaimana sejarah berdirinya Dinasti Abbasiyah dan siapa saja tokoh yang membangun kejayaan ini?',
      },
      {
        speaker: 'al_yaqubi',
        expression: 'normal',
        isHistoricalReconstruction: true,
        text: 'Mari kita telusuri bersama melalui 5 babak sejarah: mulai dari berdirinya Abbasiyah pada 750 M, Istana Khalifah, Baitul Hikmah, Pasar Baghdad, hingga arsip tahun 1258 M.',
        onCompleteEvent: {
          triggerQuestId: 'q_ch1_main',
          xpReward: 20,
        },
      },
    ],
  },

  ch1_start: {
    scene_id: 'ch1_start',
    title: 'Chapter 1: Lahirnya Dinasti Abbasiyah',
    background: 'kota_baghdad',
    leftSpeaker: 'player',
    rightSpeaker: 'al_yaqubi',
    dialogues: [
      {
        speaker: 'al_yaqubi',
        expression: 'normal',
        isHistoricalReconstruction: true,
        text: 'Menjelang tahun 750 M, Dinasti Umayyah melemah akibat konflik keluarga istana dan ketidakpuasan golongan Mawali—yakni kaum Muslim non-Arab.',
      },
      {
        speaker: 'player',
        expression: 'normal',
        isHistoricalReconstruction: true,
        text: 'Lalu bagaimana Bani Abbas memulai pergerakannya hingga bisa mendirikan kekuasaan baru?',
      },
      {
        speaker: 'al_yaqubi',
        expression: 'happy',
        isHistoricalReconstruction: true,
        text: 'Muhammad bin Ali merintis dakwah rahasia dari Al-Humaimah, lalu dilanjutkan panglima Abu Muslim al-Khurasani yang mengibarkan panji hitam di Khurasan.',
        onCompleteEvent: {
          unlockEncyclopediaId: 'enc_abu_muslim',
        },
      },
      {
        speaker: 'al_yaqubi',
        expression: 'normal',
        isHistoricalReconstruction: true,
        text: 'Setelah kemenangan di Pertempuran Sungai Zab pada 750 M / 132 H, Abu al-Abbas as-Saffah dibaiat di Masjid Kufah sebagai khalifah pertama Abbasiyah.',
        onCompleteEvent: {
          completeObjectiveId: 'obj_ch1_talk',
          unlockEncyclopediaId: 'enc_berdiri_abbasiyah',
          xpReward: 30,
          coinReward: 10,
        },
      },
      {
        speaker: 'player',
        expression: 'happy',
        isHistoricalReconstruction: true,
        text: 'Aku mengerti sekarang! Apa langkah berikutnya untuk menyelesaikan misi Chapter 1 ini?',
        choices: [
          {
            label: 'Buka Tantangan Kronologi Chapter 1',
            openActivityId: 'act_ch1_timeline',
            xpReward: 10,
          },
          {
            label: 'Ikuti Evaluasi Chapter 1 (5 Soal)',
            openQuizChapter: 1,
          },
          {
            label: 'Aku akan mencari Gulungan Dekrit di Selatan dulu',
            triggerQuestId: 'q_ch1_main',
          },
        ],
      },
    ],
  },

  ch2_istana: {
    scene_id: 'ch2_istana',
    title: 'Chapter 2: Masa Keemasan & Pemerintahan',
    background: 'istana_khalifah',
    leftSpeaker: 'player',
    rightSpeaker: 'wazir_fadl',
    dialogues: [
      {
        speaker: 'wazir_fadl',
        expression: 'happy',
        isHistoricalReconstruction: true,
        text: 'Salam sejahtera di halaman Istana Khalifah, {name}! Aku Wazir Al-Fadl, yang membantu menata administrasi pemerintahan Baghdad.',
      },
      {
        speaker: 'player',
        expression: 'surprised',
        isHistoricalReconstruction: true,
        text: 'Mengapa Kota Baghdad dibangun berbentuk lingkaran tepat di tepi Sungai Tigris, Tuan Wazir?',
      },
      {
        speaker: 'wazir_fadl',
        expression: 'normal',
        isHistoricalReconstruction: true,
        text: 'Khalifah kedua, Abu Ja’far al-Mansur, membangunnya pada 762 M agar pertahanan kota kokoh dan akses perdagangan sungai lancar. Ia juga menata lembaga Diwan serta pos negara.',
        onCompleteEvent: {
          unlockEncyclopediaId: 'enc_al_mansur',
        },
      },
      {
        speaker: 'wazir_fadl',
        expression: 'happy',
        isHistoricalReconstruction: true,
        text: 'Puncak keemasan berlanjut pada masa Khalifah Harun ar-Rasyid yang memakmurkan rakyat dan mendirikan rumah sakit umum, lalu Khalifah Al-Ma’mun yang memajukan ilmu pengetahuan.',
        onCompleteEvent: {
          completeObjectiveId: 'obj_ch2_talk',
          unlockEncyclopediaId: 'enc_harun_rasyid',
          xpReward: 35,
          coinReward: 15,
        },
      },
      {
        speaker: 'player',
        expression: 'happy',
        isHistoricalReconstruction: true,
        text: 'Tata kelola yang luar biasa! Aku siap menguji pemahamanku tentang kebijakan para khalifah.',
        choices: [
          {
            label: 'Mainkan Tantangan Kebijakan Khalifah',
            openActivityId: 'act_ch2_khalifah',
          },
          {
            label: 'Ikuti Evaluasi Chapter 2 (5 Soal)',
            openQuizChapter: 2,
          },
          {
            label: 'Lanjutkan menjelajahi halaman istana',
          },
        ],
      },
    ],
  },

  baitul_hikmah_01: {
    scene_id: 'baitul_hikmah_01',
    title: 'Chapter 3: Baitul Hikmah & Ilmuwan Muslim',
    background: 'baitul_hikmah',
    leftSpeaker: 'player',
    rightSpeaker: 'al_khawarizmi',
    dialogues: [
      {
        speaker: 'al_khawarizmi',
        expression: 'happy',
        isHistoricalReconstruction: true,
        text: 'Selamat datang di Baitul Hikmah, pusat kegiatan ilmu pengetahuan dan riset di Kota Baghdad.',
      },
      {
        speaker: 'player',
        expression: 'normal',
        isHistoricalReconstruction: true,
        text: 'Apa yang membuat tempat ini begitu terkenal di seluruh dunia pada masa Abbasiyah?',
      },
      {
        speaker: 'al_khawarizmi',
        expression: 'happy',
        isHistoricalReconstruction: true,
        text: 'Di sini berlangsung kegiatan penerjemahan naskah Yunani, Persia, dan India ke bahasa Arab sekaligus pengembangan ilmu baru—termasuk kitab Al-Jabr wa al-Muqabalah yang kutulis.',
        onCompleteEvent: {
          completeObjectiveId: 'obj_ch3_talk',
          unlockEncyclopediaId: 'enc_al_khawarizmi',
          triggerQuestId: 'q_side_manuscripts',
          xpReward: 40,
          coinReward: 15,
        },
      },
      {
        speaker: 'player',
        expression: 'surprised',
        isHistoricalReconstruction: true,
        text: 'Dari Al-Jabr lahir kata Aljabar, dan dari nama Tuan lahir istilah Algoritma! Di ruang ini juga ada Ibnu Sina, Ar-Razi, Al-Kindi, dan Al-Farghani.',
        choices: [
          {
            label: 'Cocokkan 5 Ilmuwan Baitul Hikmah',
            openActivityId: 'act_ch3_scientists',
          },
          {
            label: 'Ikuti Evaluasi Chapter 3 (5 Soal)',
            openQuizChapter: 3,
          },
          {
            label: 'Berdialog dengan ilmuwan lain di ruangan ini',
          },
        ],
      },
    ],
  },

  npc_ibnu_sina: {
    scene_id: 'npc_ibnu_sina',
    title: 'Ruang Medis Baitul Hikmah',
    background: 'baitul_hikmah',
    leftSpeaker: 'player',
    rightSpeaker: 'ibnu_sina',
    dialogues: [
      {
        speaker: 'ibnu_sina',
        expression: 'normal',
        isHistoricalReconstruction: true,
        text: 'Ilmu kedokteran menuntut pengamatan yang teliti, {name}. Dalam kitab Al-Qanun fi al-Tibb, aku merangkum prinsip diagnosis, pencegahan penyakit menular, serta uji obat.',
        onCompleteEvent: {
          unlockEncyclopediaId: 'enc_ibnu_sina',
          xpReward: 25,
        },
      },
      {
        speaker: 'player',
        expression: 'happy',
        isHistoricalReconstruction: true,
        text: 'Karya Al-Qanun bahkan menjadi rujukan universitas dunia selama berabad-abad. Terima kasih atas penjelasannya!',
      },
    ],
  },

  npc_ar_razi: {
    scene_id: 'npc_ar_razi',
    title: 'Catatan Klinis Ar-Razi',
    background: 'baitul_hikmah',
    leftSpeaker: 'player',
    rightSpeaker: 'ar_razi',
    dialogues: [
      {
        speaker: 'ar_razi',
        expression: 'happy',
        isHistoricalReconstruction: true,
        text: 'Ketika memimpin rumah sakit di Baghdad, aku mencatat perbedaan gejala penyakit cacar dan campak secara ilmiah dalam risalah Al-Judari wa al-Hasbah serta ensiklopedia Al-Hawi.',
        onCompleteEvent: {
          unlockEncyclopediaId: 'enc_ar_razi',
          xpReward: 25,
        },
      },
      {
        speaker: 'player',
        expression: 'normal',
        isHistoricalReconstruction: true,
        text: 'Pengamatan klinis langsung kepada pasien ternyata sudah dipelopori para dokter Muslim sejak abad ke-9 M!',
      },
    ],
  },

  npc_al_kindi: {
    scene_id: 'npc_al_kindi',
    title: 'Ruang Filsafat & Logika',
    background: 'baitul_hikmah',
    leftSpeaker: 'player',
    rightSpeaker: 'al_kindi',
    dialogues: [
      {
        speaker: 'al_kindi',
        expression: 'normal',
        isHistoricalReconstruction: true,
        text: 'Jangan pernah malu mengakui kebenaran ilmiah dari bangsa mana pun. Akal dan wahyu sama-sama menuntun manusia memahami ciptaan Tuhan.',
        onCompleteEvent: {
          unlockEncyclopediaId: 'enc_al_kindi',
          xpReward: 25,
        },
      },
      {
        speaker: 'player',
        expression: 'happy',
        isHistoricalReconstruction: true,
        text: 'Pesan yang sangat bijaksana, Tuan Al-Kindi. Itu membuka wawasan tentang filsafat Islam!',
      },
    ],
  },

  npc_al_farghani: {
    scene_id: 'npc_al_farghani',
    title: 'Menara Pengamatan Astronomi',
    background: 'baitul_hikmah',
    leftSpeaker: 'player',
    rightSpeaker: 'al_farghani',
    dialogues: [
      {
        speaker: 'al_farghani',
        expression: 'happy',
        isHistoricalReconstruction: true,
        text: 'Melalui pengamatan bintang dan astrolab di observatorium Baghdad, kami menghitung ukuran lingkar bumi dan menyusun kitab Jawami Ilm an-Nujum.',
        onCompleteEvent: {
          unlockEncyclopediaId: 'enc_al_farghani',
          xpReward: 25,
        },
      },
      {
        speaker: 'player',
        expression: 'surprised',
        isHistoricalReconstruction: true,
        text: 'Bahkan pengukuran tinggi air Sungai Nil dengan Nilometer juga merupakan rancangan keilmuan Tuan!',
      },
    ],
  },

  ch4_pasar: {
    scene_id: 'ch4_pasar',
    title: 'Chapter 4: Kemajuan Ekonomi Pasar Baghdad',
    background: 'pasar_baghdad',
    leftSpeaker: 'player',
    rightSpeaker: 'zayd_merchant',
    dialogues: [
      {
        speaker: 'zayd_merchant',
        expression: 'happy',
        isHistoricalReconstruction: true,
        text: 'Selamat datang di Pasar Baghdad! Dari sini barang dagangan Jalur Sutra mengalir: sutra Tiongkok, rempah Nusantara dan India, hingga kertas dan keramik indah.',
      },
      {
        speaker: 'player',
        expression: 'surprised',
        isHistoricalReconstruction: true,
        text: 'Ramai sekali! Bagaimana para pedagang membawa uang dalam jumlah besar tanpa khawatir perampokan di perjalanan?',
      },
      {
        speaker: 'zayd_merchant',
        expression: 'normal',
        isHistoricalReconstruction: true,
        text: 'Kami memakai sistem Suftajah—semacam cek atau wesel perjalanan—selain koin emas Dinar dan perak Dirham. Pengawas pasar (Muhtasib) juga memastikan timbangan selalu jujur.',
        onCompleteEvent: {
          completeObjectiveId: 'obj_ch4_pasar',
          unlockEncyclopediaId: 'enc_perdagangan_baghdad',
          xpReward: 30,
          coinReward: 15,
        },
      },
      {
        speaker: 'player',
        expression: 'happy',
        isHistoricalReconstruction: true,
        text: 'Sungguh maju sistem ekonomi Abbasiyah! Sekarang aku akan menemui Ustadzah Salma di Pusat Pendidikan.',
      },
    ],
  },

  ch4_pendidikan: {
    scene_id: 'ch4_pendidikan',
    title: 'Chapter 4: Madrasah & Kebudayaan Islam',
    background: 'kota_baghdad',
    leftSpeaker: 'player',
    rightSpeaker: 'ustadzah_salma',
    dialogues: [
      {
        speaker: 'ustadzah_salma',
        expression: 'happy',
        isHistoricalReconstruction: true,
        text: 'Assalamu’alaikum, {name}. Di Pusat Pendidikan ini anak-anak mulai belajar membaca di Kuttab, berdiskusi di halaqah masjid, hingga menempuh ilmu di Madrasah Nizamiyah.',
      },
      {
        speaker: 'player',
        expression: 'normal',
        isHistoricalReconstruction: true,
        text: 'Apa keistimewaan Madrasah Nizamiyah bagi para penuntut ilmu pada masa itu?',
      },
      {
        speaker: 'ustadzah_salma',
        expression: 'happy',
        isHistoricalReconstruction: true,
        text: 'Pelajar mendapat beasiswa, asrama, serta akses perpustakaan. Bersamaan dengan itu, seni kaligrafi, arsitektur kubah, dan sastra berkembang memancarkan keindahan Islam.',
        onCompleteEvent: {
          completeObjectiveId: 'obj_ch4_edu',
          unlockEncyclopediaId: 'enc_pendidikan_nizamiyah',
          xpReward: 35,
          coinReward: 15,
        },
      },
      {
        speaker: 'player',
        expression: 'happy',
        isHistoricalReconstruction: true,
        text: 'Aku siap mengelompokkan bukti kemajuan peradaban Islam dan menuntaskan Chapter 4!',
        choices: [
          {
            label: 'Mainkan Klasifikasi Peradaban Emas',
            openActivityId: 'act_ch4_civilization',
          },
          {
            label: 'Ikuti Evaluasi Chapter 4 (5 Soal)',
            openQuizChapter: 4,
          },
          {
            label: 'Kembali menjelajahi kota',
          },
        ],
      },
    ],
  },

  ch5_kemunduran: {
    scene_id: 'ch5_kemunduran',
    title: 'Chapter 5: Kemunduran & Jatuhnya Baghdad (1258 M)',
    background: 'istana_khalifah',
    leftSpeaker: 'player',
    rightSpeaker: 'ibn_kathir',
    dialogues: [
      {
        speaker: 'ibn_kathir',
        expression: 'sad',
        isHistoricalReconstruction: true,
        text: 'Setiap peradaban besar menyimpan pelajaran berharga, {name}. Setelah berabad-abad berjaya, Dinasti Abbasiyah perlahan mengalami kemunduran.',
      },
      {
        speaker: 'player',
        expression: 'sad',
        isHistoricalReconstruction: true,
        text: 'Apa yang menyebabkan kekuasaan sebesar Baghdad akhirnya melemah dan runtuh?',
      },
      {
        speaker: 'ibn_kathir',
        expression: 'normal',
        isHistoricalReconstruction: true,
        text: 'Dari dalam (internal), terjadi perebutan kekuasaan istana, kemerosotan ekonomi, serta dominasi pengawal Turki, dinasti Buwaihi, dan Saljuk yang membuat wibawa khalifah melemah.',
        onCompleteEvent: {
          unlockEncyclopediaId: 'enc_kemunduran_internal',
        },
      },
      {
        speaker: 'ibn_kathir',
        expression: 'sad',
        isHistoricalReconstruction: true,
        text: 'Sementara dari luar (eksternal), tekanan Perang Salib disusul serangan pasukan Mongol pimpinan Hulagu Khan. Pada tahun 1258 M / 656 H, Baghdad pun jatuh dan Baitul Hikmah hancur.',
        onCompleteEvent: {
          completeObjectiveId: 'obj_ch5_talk',
          unlockEncyclopediaId: 'enc_serangan_mongol',
          xpReward: 40,
          coinReward: 20,
        },
      },
      {
        speaker: 'player',
        expression: 'normal',
        isHistoricalReconstruction: true,
        text: 'Sungguh menggetarkan. Persatuan, kepemimpinan amanah, dan ilmu pengetahuan harus selalu kita jaga agar tidak terulang.',
        choices: [
          {
            label: 'Analisis Faktor Internal & Eksternal',
            openActivityId: 'act_ch5_fall',
          },
          {
            label: 'Ikuti Evaluasi Chapter 5 (5 Soal)',
            openQuizChapter: 5,
          },
          {
            label: 'Ikuti Evaluasi Akhir Komprehensif (10 Soal)',
            openQuizChapter: 0,
          },
        ],
      },
    ],
  },
};

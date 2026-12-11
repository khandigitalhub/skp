/**
 * Bangladesh administrative structure used to seed the location tree.
 * [name_en, name_bn] pairs. Coordinates are district/division centroids and are
 * only used to suggest the closest area from a GPS fix — never for routing.
 * Admins can add, rename, disable or re-parent any node in Location Management.
 */
export const BD_DIVISIONS = [
  ['Dhaka', 'ঢাকা', 23.8103, 90.4125, [
    ['Dhaka', 'ঢাকা', 23.8103, 90.4125, [
      ['Dhamrai', 'ধামরাই'], ['Dohar', 'দোহার'], ['Keraniganj', 'কেরানীগঞ্জ'], ['Nawabganj', 'নবাবগঞ্জ'], ['Savar', 'সাভার'],
      ['Adabor', 'আদাবর'], ['Badda', 'বাড্ডা'], ['Bangshal', 'বংশাল'], ['Cantonment', 'ক্যান্টনমেন্ট'], ['Chawkbazar', 'চকবাজার'],
      ['Dakshinkhan', 'দক্ষিণখান'], ['Demra', 'ডেমরা'], ['Dhanmondi', 'ধানমন্ডি'], ['Gulshan', 'গুলশান'], ['Hazaribagh', 'হাজারীবাগ'],
      ['Jatrabari', 'যাত্রাবাড়ী'], ['Kafrul', 'কাফরুল'], ['Khilgaon', 'খিলগাঁও'], ['Kotwali', 'কোতোয়ালি'], ['Lalbagh', 'লালবাগ'],
      ['Mirpur', 'মিরপুর'], ['Mohammadpur', 'মোহাম্মদপুর'], ['Motijheel', 'মতিঝিল'], ['Pallabi', 'পল্লবী'], ['Ramna', 'রমনা'],
      ['Sabujbagh', 'সবুজবাগ'], ['Shahbagh', 'শাহবাগ'], ['Sher-e-Bangla Nagar', 'শেরেবাংলা নগর'], ['Shyampur', 'শ্যামপুর'],
      ['Sutrapur', 'সূত্রাপুর'], ['Tejgaon', 'তেজগাঁও'], ['Turag', 'তুরাগ'], ['Uttara', 'উত্তরা'], ['Uttarkhan', 'উত্তরখান'], ['Vatara', 'ভাটারা'],
    ]],
    ['Gazipur', 'গাজীপুর', 23.9999, 90.4203, [
      ['Gazipur Sadar', 'গাজীপুর সদর'], ['Kaliakair', 'কালিয়াকৈর'], ['Kaliganj', 'কালীগঞ্জ'], ['Kapasia', 'কাপাসিয়া'],
      ['Sreepur', 'শ্রীপুর'], ['Tongi', 'টঙ্গী'],
    ]],
    ['Kishoreganj', 'কিশোরগঞ্জ', 24.4449, 90.7766, [
      ['Kishoreganj Sadar', 'কিশোরগঞ্জ সদর'], ['Austagram', 'অষ্টগ্রাম'], ['Bajitpur', 'বাজিতপুর'], ['Bhairab', 'ভৈরব'],
      ['Hossainpur', 'হোসেনপুর'], ['Itna', 'ইটনা'], ['Karimganj', 'করিমগঞ্জ'], ['Katiadi', 'কটিয়াদী'],
      ['Kuliarchar', 'কুলিয়ারচর'], ['Mithamain', 'মিঠামইন'], ['Nikli', 'নিকলী'], ['Pakundia', 'পাকুন্দিয়া'], ['Tarail', 'তাড়াইল'],
    ]],
    ['Manikganj', 'মানিকগঞ্জ', 23.8617, 90.0003, [
      ['Manikganj Sadar', 'মানিকগঞ্জ সদর'], ['Daulatpur', 'দৌলতপুর'], ['Ghior', 'ঘিওর'], ['Harirampur', 'হরিরামপুর'],
      ['Saturia', 'সাটুরিয়া'], ['Shibalaya', 'শিবালয়'], ['Singair', 'সিংগাইর'],
    ]],
    ['Munshiganj', 'মুন্সিগঞ্জ', 23.5422, 90.5305, [
      ['Munshiganj Sadar', 'মুন্সিগঞ্জ সদর'], ['Gazaria', 'গজারিয়া'], ['Lohajang', 'লৌহজং'],
      ['Sirajdikhan', 'সিরাজদিখান'], ['Sreenagar', 'শ্রীনগর'], ['Tongibari', 'টংগীবাড়ী'],
    ]],
    ['Narayanganj', 'নারায়ণগঞ্জ', 23.6238, 90.5000, [
      ['Narayanganj Sadar', 'নারায়ণগঞ্জ সদর'], ['Araihazar', 'আড়াইহাজার'], ['Bandar', 'বন্দর'],
      ['Rupganj', 'রূপগঞ্জ'], ['Sonargaon', 'সোনারগাঁও'],
    ]],
    ['Narsingdi', 'নরসিংদী', 23.9322, 90.7151, [
      ['Narsingdi Sadar', 'নরসিংদী সদর'], ['Belabo', 'বেলাবো'], ['Monohardi', 'মনোহরদী'],
      ['Palash', 'পলাশ'], ['Raipura', 'রায়পুরা'], ['Shibpur', 'শিবপুর'],
    ]],
    ['Tangail', 'টাঙ্গাইল', 24.2513, 89.9167, [
      ['Tangail Sadar', 'টাঙ্গাইল সদর'], ['Basail', 'বাসাইল'], ['Bhuapur', 'ভূঞাপুর'], ['Delduar', 'দেলদুয়ার'],
      ['Dhanbari', 'ধনবাড়ী'], ['Ghatail', 'ঘাটাইল'], ['Gopalpur', 'গোপালপুর'], ['Kalihati', 'কালিহাতী'],
      ['Madhupur', 'মধুপুর'], ['Mirzapur', 'মির্জাপুর'], ['Nagarpur', 'নাগরপুর'], ['Sakhipur', 'সখীপুর'],
    ]],
    ['Faridpur', 'ফরিদপুর', 23.6070, 89.8429, [
      ['Faridpur Sadar', 'ফরিদপুর সদর'], ['Alfadanga', 'আলফাডাঙ্গা'], ['Bhanga', 'ভাঙ্গা'], ['Boalmari', 'বোয়ালমারী'],
      ['Charbhadrasan', 'চরভদ্রাসন'], ['Madhukhali', 'মধুখালী'], ['Nagarkanda', 'নগরকান্দা'],
      ['Sadarpur', 'সদরপুর'], ['Saltha', 'সালথা'],
    ]],
    ['Gopalganj', 'গোপালগঞ্জ', 23.0050, 89.8266, [
      ['Gopalganj Sadar', 'গোপালগঞ্জ সদর'], ['Kashiani', 'কাশিয়ানী'], ['Kotalipara', 'কোটালীপাড়া'],
      ['Muksudpur', 'মুকসুদপুর'], ['Tungipara', 'টুঙ্গিপাড়া'],
    ]],
    ['Madaripur', 'মাদারীপুর', 23.1640, 90.1897, [
      ['Madaripur Sadar', 'মাদারীপুর সদর'], ['Kalkini', 'কালকিনি'], ['Rajoir', 'রাজৈর'],
      ['Shibchar', 'শিবচর'], ['Dasar', 'ডাসার'],
    ]],
    ['Rajbari', 'রাজবাড়ী', 23.7574, 89.6445, [
      ['Rajbari Sadar', 'রাজবাড়ী সদর'], ['Baliakandi', 'বালিয়াকান্দি'], ['Goalanda', 'গোয়ালন্দ'],
      ['Pangsha', 'পাংশা'], ['Kalukhali', 'কালুখালী'],
    ]],
    ['Shariatpur', 'শরীয়তপুর', 23.2423, 90.4348, [
      ['Shariatpur Sadar', 'শরীয়তপুর সদর'], ['Bhedarganj', 'ভেদরগঞ্জ'], ['Damudya', 'ডামুড্যা'],
      ['Gosairhat', 'গোসাইরহাট'], ['Naria', 'নড়িয়া'], ['Zanjira', 'জাজিরা'],
    ]],
  ]],

  ['Chattogram', 'চট্টগ্রাম', 22.3569, 91.7832, [
    ['Chattogram', 'চট্টগ্রাম', 22.3569, 91.7832, [
      ['Anwara', 'আনোয়ারা'], ['Banshkhali', 'বাঁশখালী'], ['Boalkhali', 'বোয়ালখালী'], ['Chandanaish', 'চন্দনাইশ'],
      ['Fatikchhari', 'ফটিকছড়ি'], ['Hathazari', 'হাটহাজারী'], ['Lohagara', 'লোহাগাড়া'], ['Mirsharai', 'মীরসরাই'],
      ['Patiya', 'পটিয়া'], ['Rangunia', 'রাঙ্গুনিয়া'], ['Raozan', 'রাউজান'], ['Sandwip', 'সন্দ্বীপ'],
      ['Satkania', 'সাতকানিয়া'], ['Sitakunda', 'সীতাকুণ্ড'], ['Karnaphuli', 'কর্ণফুলী'],
      ['Kotwali', 'কোতোয়ালি'], ['Double Mooring', 'ডবলমুরিং'], ['Pahartali', 'পাহাড়তলী'], ['Panchlaish', 'পাঁচলাইশ'],
      ['Halishahar', 'হালিশহর'], ['Bakalia', 'বাকলিয়া'], ['Chandgaon', 'চাঁদগাঁও'], ['Patenga', 'পতেঙ্গা'],
    ]],
    ["Cox's Bazar", 'কক্সবাজার', 21.4272, 92.0058, [
      ["Cox's Bazar Sadar", 'কক্সবাজার সদর'], ['Chakaria', 'চকরিয়া'], ['Kutubdia', 'কুতুবদিয়া'],
      ['Maheshkhali', 'মহেশখালী'], ['Ramu', 'রামু'], ['Teknaf', 'টেকনাফ'], ['Ukhia', 'উখিয়া'], ['Pekua', 'পেকুয়া'],
    ]],
    ['Cumilla', 'কুমিল্লা', 23.4607, 91.1809, [
      ['Cumilla Adarsha Sadar', 'কুমিল্লা আদর্শ সদর'], ['Cumilla Sadar Dakshin', 'কুমিল্লা সদর দক্ষিণ'],
      ['Barura', 'বরুড়া'], ['Brahmanpara', 'ব্রাহ্মণপাড়া'], ['Burichang', 'বুড়িচং'], ['Chandina', 'চান্দিনা'],
      ['Chauddagram', 'চৌদ্দগ্রাম'], ['Daudkandi', 'দাউদকান্দি'], ['Debidwar', 'দেবিদ্বার'], ['Homna', 'হোমনা'],
      ['Laksam', 'লাকসাম'], ['Manoharganj', 'মনোহরগঞ্জ'], ['Meghna', 'মেঘনা'], ['Muradnagar', 'মুরাদনগর'],
      ['Nangalkot', 'নাঙ্গলকোট'], ['Titas', 'তিতাস'],
    ]],
    ['Brahmanbaria', 'ব্রাহ্মণবাড়িয়া', 23.9571, 91.1115, [
      ['Brahmanbaria Sadar', 'ব্রাহ্মণবাড়িয়া সদর'], ['Akhaura', 'আখাউড়া'], ['Ashuganj', 'আশুগঞ্জ'],
      ['Bancharampur', 'বাঞ্ছারামপুর'], ['Bijoynagar', 'বিজয়নগর'], ['Kasba', 'কসবা'],
      ['Nabinagar', 'নবীনগর'], ['Nasirnagar', 'নাসিরনগর'], ['Sarail', 'সরাইল'],
    ]],
    ['Chandpur', 'চাঁদপুর', 23.2333, 90.6712, [
      ['Chandpur Sadar', 'চাঁদপুর সদর'], ['Faridganj', 'ফরিদগঞ্জ'], ['Haimchar', 'হাইমচর'],
      ['Haziganj', 'হাজীগঞ্জ'], ['Kachua', 'কচুয়া'], ['Matlab Uttar', 'মতলব উত্তর'],
      ['Matlab Dakshin', 'মতলব দক্ষিণ'], ['Shahrasti', 'শাহরাস্তি'],
    ]],
    ['Feni', 'ফেনী', 23.0159, 91.3976, [
      ['Feni Sadar', 'ফেনী সদর'], ['Chhagalnaiya', 'ছাগলনাইয়া'], ['Daganbhuiyan', 'দাগনভূঞা'],
      ['Parshuram', 'পরশুরাম'], ['Sonagazi', 'সোনাগাজী'], ['Fulgazi', 'ফুলগাজী'],
    ]],
    ['Noakhali', 'নোয়াখালী', 22.8696, 91.0995, [
      ['Noakhali Sadar', 'নোয়াখালী সদর'], ['Begumganj', 'বেগমগঞ্জ'], ['Chatkhil', 'চাটখিল'],
      ['Companiganj', 'কোম্পানীগঞ্জ'], ['Hatiya', 'হাতিয়া'], ['Kabirhat', 'কবিরহাট'],
      ['Senbagh', 'সেনবাগ'], ['Sonaimuri', 'সোনাইমুড়ী'], ['Subarnachar', 'সুবর্ণচর'],
    ]],
    ['Lakshmipur', 'লক্ষ্মীপুর', 22.9447, 90.8282, [
      ['Lakshmipur Sadar', 'লক্ষ্মীপুর সদর'], ['Kamalnagar', 'কমলনগর'], ['Raipur', 'রায়পুর'],
      ['Ramganj', 'রামগঞ্জ'], ['Ramgati', 'রামগতি'],
    ]],
    ['Khagrachhari', 'খাগড়াছড়ি', 23.1193, 91.9847, [
      ['Khagrachhari Sadar', 'খাগড়াছড়ি সদর'], ['Dighinala', 'দীঘিনালা'], ['Guimara', 'গুইমারা'],
      ['Lakshmichhari', 'লক্ষ্মীছড়ি'], ['Mahalchhari', 'মহালছড়ি'], ['Manikchhari', 'মানিকছড়ি'],
      ['Matiranga', 'মাটিরাঙ্গা'], ['Panchhari', 'পানছড়ি'], ['Ramgarh', 'রামগড়'],
    ]],
    ['Rangamati', 'রাঙ্গামাটি', 22.6533, 92.1735, [
      ['Rangamati Sadar', 'রাঙ্গামাটি সদর'], ['Baghaichhari', 'বাঘাইছড়ি'], ['Barkal', 'বরকল'],
      ['Kawkhali', 'কাউখালী'], ['Belaichhari', 'বিলাইছড়ি'], ['Kaptai', 'কাপ্তাই'],
      ['Juraichhari', 'জুরাছড়ি'], ['Langadu', 'লংগদু'], ['Naniarchar', 'নানিয়ারচর'], ['Rajasthali', 'রাজস্থলী'],
    ]],
    ['Bandarban', 'বান্দরবান', 22.1953, 92.2184, [
      ['Bandarban Sadar', 'বান্দরবান সদর'], ['Alikadam', 'আলীকদম'], ['Lama', 'লামা'],
      ['Naikhongchhari', 'নাইক্ষ্যংছড়ি'], ['Rowangchhari', 'রোয়াংছড়ি'], ['Ruma', 'রুমা'], ['Thanchi', 'থানচি'],
    ]],
  ]],

  ['Rajshahi', 'রাজশাহী', 24.3636, 88.6241, [
    ['Rajshahi', 'রাজশাহী', 24.3636, 88.6241, [
      ['Boalia', 'বোয়ালিয়া'], ['Motihar', 'মতিহার'], ['Rajpara', 'রাজপাড়া'], ['Shah Makhdum', 'শাহ মখদুম'],
      ['Bagha', 'বাঘা'], ['Bagmara', 'বাগমারা'], ['Charghat', 'চারঘাট'], ['Durgapur', 'দুর্গাপুর'],
      ['Godagari', 'গোদাগাড়ী'], ['Mohanpur', 'মোহনপুর'], ['Paba', 'পবা'], ['Puthia', 'পুঠিয়া'], ['Tanore', 'তানোর'],
    ]],
    ['Bogura', 'বগুড়া', 24.8465, 89.3773, [
      ['Bogura Sadar', 'বগুড়া সদর'], ['Adamdighi', 'আদমদীঘি'], ['Dhunat', 'ধুনট'], ['Dupchanchia', 'দুপচাঁচিয়া'],
      ['Gabtali', 'গাবতলী'], ['Kahaloo', 'কাহালু'], ['Nandigram', 'নন্দীগ্রাম'], ['Sariakandi', 'সারিয়াকান্দি'],
      ['Shajahanpur', 'শাজাহানপুর'], ['Sherpur', 'শেরপুর'], ['Shibganj', 'শিবগঞ্জ'], ['Sonatola', 'সোনাতলা'],
    ]],
    ['Joypurhat', 'জয়পুরহাট', 25.0947, 89.0227, [
      ['Joypurhat Sadar', 'জয়পুরহাট সদর'], ['Akkelpur', 'আক্কেলপুর'], ['Kalai', 'কালাই'],
      ['Khetlal', 'ক্ষেতলাল'], ['Panchbibi', 'পাঁচবিবি'],
    ]],
    ['Naogaon', 'নওগাঁ', 24.7936, 88.9318, [
      ['Naogaon Sadar', 'নওগাঁ সদর'], ['Atrai', 'আত্রাই'], ['Badalgachhi', 'বদলগাছী'], ['Dhamoirhat', 'ধামইরহাট'],
      ['Manda', 'মান্দা'], ['Mahadevpur', 'মহাদেবপুর'], ['Niamatpur', 'নিয়ামতপুর'], ['Patnitala', 'পত্নীতলা'],
      ['Porsha', 'পোরশা'], ['Raninagar', 'রাণীনগর'], ['Sapahar', 'সাপাহার'],
    ]],
    ['Natore', 'নাটোর', 24.4206, 89.0003, [
      ['Natore Sadar', 'নাটোর সদর'], ['Bagatipara', 'বাগাতিপাড়া'], ['Baraigram', 'বড়াইগ্রাম'],
      ['Gurudaspur', 'গুরুদাসপুর'], ['Lalpur', 'লালপুর'], ['Singra', 'সিংড়া'], ['Naldanga', 'নলডাঙ্গা'],
    ]],
    ['Chapainawabganj', 'চাঁপাইনবাবগঞ্জ', 24.5965, 88.2775, [
      ['Chapainawabganj Sadar', 'চাঁপাইনবাবগঞ্জ সদর'], ['Bholahat', 'ভোলাহাট'], ['Gomastapur', 'গোমস্তাপুর'],
      ['Nachole', 'নাচোল'], ['Shibganj', 'শিবগঞ্জ'],
    ]],
    ['Pabna', 'পাবনা', 24.0064, 89.2372, [
      ['Pabna Sadar', 'পাবনা সদর'], ['Atgharia', 'আটঘরিয়া'], ['Bera', 'বেড়া'], ['Bhangura', 'ভাঙ্গুড়া'],
      ['Chatmohar', 'চাটমোহর'], ['Faridpur', 'ফরিদপুর'], ['Ishwardi', 'ঈশ্বরদী'], ['Santhia', 'সাঁথিয়া'], ['Sujanagar', 'সুজানগর'],
    ]],
    ['Sirajganj', 'সিরাজগঞ্জ', 24.4534, 89.7007, [
      ['Sirajganj Sadar', 'সিরাজগঞ্জ সদর'], ['Belkuchi', 'বেলকুচি'], ['Chauhali', 'চৌহালী'],
      ['Kamarkhanda', 'কামারখন্দ'], ['Kazipur', 'কাজীপুর'], ['Raiganj', 'রায়গঞ্জ'],
      ['Shahjadpur', 'শাহজাদপুর'], ['Tarash', 'তারাশ'], ['Ullapara', 'উল্লাপাড়া'],
    ]],
  ]],

  ['Khulna', 'খুলনা', 22.8456, 89.5403, [
    ['Khulna', 'খুলনা', 22.8456, 89.5403, [
      ['Khalishpur', 'খালিশপুর'], ['Daulatpur', 'দৌলতপুর'], ['Sonadanga', 'সোনাডাঙ্গা'], ['Kotwali', 'কোতোয়ালি'],
      ['Batiaghata', 'বটিয়াঘাটা'], ['Dacope', 'দাকোপ'], ['Dumuria', 'ডুমুরিয়া'], ['Dighalia', 'দিঘলিয়া'],
      ['Koyra', 'কয়রা'], ['Paikgachha', 'পাইকগাছা'], ['Phultala', 'ফুলতলা'], ['Rupsa', 'রূপসা'], ['Terokhada', 'তেরখাদা'],
    ]],
    ['Bagerhat', 'বাগেরহাট', 22.6602, 89.7895, [
      ['Bagerhat Sadar', 'বাগেরহাট সদর'], ['Chitalmari', 'চিতলমারী'], ['Fakirhat', 'ফকিরহাট'],
      ['Kachua', 'কচুয়া'], ['Mollahat', 'মোল্লাহাট'], ['Mongla', 'মোংলা'], ['Morrelganj', 'মোড়েলগঞ্জ'],
      ['Rampal', 'রামপাল'], ['Sarankhola', 'শরণখোলা'],
    ]],
    ['Chuadanga', 'চুয়াডাঙ্গা', 23.6402, 88.8418, [
      ['Chuadanga Sadar', 'চুয়াডাঙ্গা সদর'], ['Alamdanga', 'আলমডাঙ্গা'],
      ['Damurhuda', 'দামুড়হুদা'], ['Jibannagar', 'জীবননগর'],
    ]],
    ['Jashore', 'যশোর', 23.1664, 89.2081, [
      ['Jashore Sadar', 'যশোর সদর'], ['Abhaynagar', 'অভয়নগর'], ['Bagherpara', 'বাঘারপাড়া'],
      ['Chaugachha', 'চৌগাছা'], ['Jhikargachha', 'ঝিকরগাছা'], ['Keshabpur', 'কেশবপুর'],
      ['Manirampur', 'মণিরামপুর'], ['Sharsha', 'শার্শা'],
    ]],
    ['Jhenaidah', 'ঝিনাইদহ', 23.5448, 89.1539, [
      ['Jhenaidah Sadar', 'ঝিনাইদহ সদর'], ['Harinakunda', 'হরিণাকুণ্ডু'], ['Kaliganj', 'কালীগঞ্জ'],
      ['Kotchandpur', 'কোটচাঁদপুর'], ['Maheshpur', 'মহেশপুর'], ['Shailkupa', 'শৈলকুপা'],
    ]],
    ['Kushtia', 'কুষ্টিয়া', 23.9013, 89.1206, [
      ['Kushtia Sadar', 'কুষ্টিয়া সদর'], ['Bheramara', 'ভেড়ামারা'], ['Daulatpur', 'দৌলতপুর'],
      ['Khoksa', 'খোকসা'], ['Kumarkhali', 'কুমারখালী'], ['Mirpur', 'মিরপুর'],
    ]],
    ['Magura', 'মাগুরা', 23.4855, 89.4198, [
      ['Magura Sadar', 'মাগুরা সদর'], ['Mohammadpur', 'মোহাম্মদপুর'],
      ['Shalikha', 'শালিখা'], ['Sreepur', 'শ্রীপুর'],
    ]],
    ['Meherpur', 'মেহেরপুর', 23.7622, 88.6318, [
      ['Meherpur Sadar', 'মেহেরপুর সদর'], ['Gangni', 'গাংনী'], ['Mujibnagar', 'মুজিবনগর'],
    ]],
    ['Narail', 'নড়াইল', 23.1725, 89.5127, [
      ['Narail Sadar', 'নড়াইল সদর'], ['Kalia', 'কালিয়া'], ['Lohagara', 'লোহাগড়া'],
    ]],
    ['Satkhira', 'সাতক্ষীরা', 22.7185, 89.0705, [
      ['Satkhira Sadar', 'সাতক্ষীরা সদর'], ['Assasuni', 'আশাশুনি'], ['Debhata', 'দেবহাটা'],
      ['Kalaroa', 'কলারোয়া'], ['Kaliganj', 'কালীগঞ্জ'], ['Shyamnagar', 'শ্যামনগর'], ['Tala', 'তালা'],
    ]],
  ]],

  ['Barishal', 'বরিশাল', 22.7010, 90.3535, [
    ['Barishal', 'বরিশাল', 22.7010, 90.3535, [
      ['Barishal Sadar', 'বরিশাল সদর'], ['Agailjhara', 'আগৈলঝাড়া'], ['Babuganj', 'বাবুগঞ্জ'],
      ['Bakerganj', 'বাকেরগঞ্জ'], ['Banaripara', 'বানারীপাড়া'], ['Gaurnadi', 'গৌরনদী'],
      ['Hizla', 'হিজলা'], ['Mehendiganj', 'মেহেন্দিগঞ্জ'], ['Muladi', 'মুলাদী'], ['Wazirpur', 'উজিরপুর'],
    ]],
    ['Barguna', 'বরগুনা', 22.1596, 90.1266, [
      ['Barguna Sadar', 'বরগুনা সদর'], ['Amtali', 'আমতলী'], ['Bamna', 'বামনা'],
      ['Betagi', 'বেতাগী'], ['Patharghata', 'পাথরঘাটা'], ['Taltali', 'তালতলী'],
    ]],
    ['Bhola', 'ভোলা', 22.6859, 90.6482, [
      ['Bhola Sadar', 'ভোলা সদর'], ['Borhanuddin', 'বোরহানউদ্দিন'], ['Char Fasson', 'চরফ্যাশন'],
      ['Daulatkhan', 'দৌলতখান'], ['Lalmohan', 'লালমোহন'], ['Manpura', 'মনপুরা'], ['Tazumuddin', 'তজুমদ্দিন'],
    ]],
    ['Jhalokathi', 'ঝালকাঠি', 22.6406, 90.1987, [
      ['Jhalokathi Sadar', 'ঝালকাঠি সদর'], ['Kathalia', 'কাঠালিয়া'],
      ['Nalchity', 'নলছিটি'], ['Rajapur', 'রাজাপুর'],
    ]],
    ['Patuakhali', 'পটুয়াখালী', 22.3596, 90.3298, [
      ['Patuakhali Sadar', 'পটুয়াখালী সদর'], ['Bauphal', 'বাউফল'], ['Dashmina', 'দশমিনা'],
      ['Dumki', 'দুমকি'], ['Galachipa', 'গলাচিপা'], ['Kalapara', 'কলাপাড়া'],
      ['Mirzaganj', 'মির্জাগঞ্জ'], ['Rangabali', 'রাঙ্গাবালী'],
    ]],
    ['Pirojpur', 'পিরোজপুর', 22.5841, 89.9720, [
      ['Pirojpur Sadar', 'পিরোজপুর সদর'], ['Bhandaria', 'ভান্ডারিয়া'], ['Kawkhali', 'কাউখালী'],
      ['Mathbaria', 'মঠবাড়ীয়া'], ['Nazirpur', 'নাজিরপুর'], ['Nesarabad', 'নেছারাবাদ'], ['Zianagar', 'জিয়ানগর'],
    ]],
  ]],

  ['Sylhet', 'সিলেট', 24.8949, 91.8687, [
    ['Sylhet', 'সিলেট', 24.8949, 91.8687, [
      ['Sylhet Sadar', 'সিলেট সদর'], ['Balaganj', 'বালাগঞ্জ'], ['Beanibazar', 'বিয়ানীবাজার'],
      ['Bishwanath', 'বিশ্বনাথ'], ['Companiganj', 'কোম্পানীগঞ্জ'], ['Dakshin Surma', 'দক্ষিণ সুরমা'],
      ['Fenchuganj', 'ফেঞ্চুগঞ্জ'], ['Golapganj', 'গোলাপগঞ্জ'], ['Gowainghat', 'গোয়াইনঘাট'],
      ['Jaintiapur', 'জৈন্তাপুর'], ['Kanaighat', 'কানাইঘাট'], ['Osmani Nagar', 'ওসমানীনগর'], ['Zakiganj', 'জকিগঞ্জ'],
    ]],
    ['Habiganj', 'হবিগঞ্জ', 24.3745, 91.4155, [
      ['Habiganj Sadar', 'হবিগঞ্জ সদর'], ['Ajmiriganj', 'আজমিরীগঞ্জ'], ['Bahubal', 'বাহুবল'],
      ['Baniyachong', 'বানিয়াচং'], ['Chunarughat', 'চুনারুঘাট'], ['Lakhai', 'লাখাই'],
      ['Madhabpur', 'মাধবপুর'], ['Nabiganj', 'নবীগঞ্জ'], ['Shayestaganj', 'শায়েস্তাগঞ্জ'],
    ]],
    ['Moulvibazar', 'মৌলভীবাজার', 24.4829, 91.7774, [
      ['Moulvibazar Sadar', 'মৌলভীবাজার সদর'], ['Barlekha', 'বড়লেখা'], ['Juri', 'জুড়ী'],
      ['Kamalganj', 'কমলগঞ্জ'], ['Kulaura', 'কুলাউড়া'], ['Rajnagar', 'রাজনগর'], ['Sreemangal', 'শ্রীমঙ্গল'],
    ]],
    ['Sunamganj', 'সুনামগঞ্জ', 25.0658, 91.3950, [
      ['Sunamganj Sadar', 'সুনামগঞ্জ সদর'], ['Bishwamvarpur', 'বিশ্বম্ভরপুর'], ['Chhatak', 'ছাতক'],
      ['Derai', 'দিরাই'], ['Dharampasha', 'ধর্মপাশা'], ['Dowarabazar', 'দোয়ারাবাজার'],
      ['Jagannathpur', 'জগন্নাথপুর'], ['Jamalganj', 'জামালগঞ্জ'], ['Sulla', 'শাল্লা'],
      ['Tahirpur', 'তাহিরপুর'], ['Madhyanagar', 'মধ্যনগর'],
    ]],
  ]],

  ['Rangpur', 'রংপুর', 25.7439, 89.2752, [
    ['Rangpur', 'রংপুর', 25.7439, 89.2752, [
      ['Rangpur Sadar', 'রংপুর সদর'], ['Badarganj', 'বদরগঞ্জ'], ['Gangachara', 'গঙ্গাচড়া'],
      ['Kaunia', 'কাউনিয়া'], ['Mithapukur', 'মিঠাপুকুর'], ['Pirgachha', 'পীরগাছা'],
      ['Pirganj', 'পীরগঞ্জ'], ['Taraganj', 'তারাগঞ্জ'],
    ]],
    ['Dinajpur', 'দিনাজপুর', 25.6217, 88.6354, [
      ['Dinajpur Sadar', 'দিনাজপুর সদর'], ['Birampur', 'বিরামপুর'], ['Birganj', 'বীরগঞ্জ'],
      ['Biral', 'বিরল'], ['Bochaganj', 'বোচাগঞ্জ'], ['Chirirbandar', 'চিরিরবন্দর'], ['Fulbari', 'ফুলবাড়ী'],
      ['Ghoraghat', 'ঘোড়াঘাট'], ['Hakimpur', 'হাকিমপুর'], ['Kaharole', 'কাহারোল'],
      ['Khansama', 'খানসামা'], ['Nawabganj', 'নবাবগঞ্জ'], ['Parbatipur', 'পার্বতীপুর'],
    ]],
    ['Gaibandha', 'গাইবান্ধা', 25.3288, 89.5284, [
      ['Gaibandha Sadar', 'গাইবান্ধা সদর'], ['Phulchhari', 'ফুলছড়ি'], ['Gobindaganj', 'গোবিন্দগঞ্জ'],
      ['Palashbari', 'পলাশবাড়ী'], ['Sadullapur', 'সাদুল্লাপুর'], ['Saghata', 'সাঘাটা'], ['Sundarganj', 'সুন্দরগঞ্জ'],
    ]],
    ['Kurigram', 'কুড়িগ্রাম', 25.8054, 89.6362, [
      ['Kurigram Sadar', 'কুড়িগ্রাম সদর'], ['Bhurungamari', 'ভুরুঙ্গামারী'], ['Char Rajibpur', 'চর রাজিবপুর'],
      ['Chilmari', 'চিলমারী'], ['Phulbari', 'ফুলবাড়ী'], ['Nageshwari', 'নাগেশ্বরী'],
      ['Rajarhat', 'রাজারহাট'], ['Raumari', 'রৌমারী'], ['Ulipur', 'উলিপুর'],
    ]],
    ['Lalmonirhat', 'লালমনিরহাট', 25.9923, 89.2847, [
      ['Lalmonirhat Sadar', 'লালমনিরহাট সদর'], ['Aditmari', 'আদিতমারী'],
      ['Hatibandha', 'হাতীবান্ধা'], ['Kaliganj', 'কালীগঞ্জ'], ['Patgram', 'পাটগ্রাম'],
    ]],
    ['Nilphamari', 'নীলফামারী', 25.9317, 88.8560, [
      ['Nilphamari Sadar', 'নীলফামারী সদর'], ['Dimla', 'ডিমলা'], ['Domar', 'ডোমার'],
      ['Jaldhaka', 'জলঢাকা'], ['Kishoreganj', 'কিশোরগঞ্জ'], ['Saidpur', 'সৈয়দপুর'],
    ]],
    ['Panchagarh', 'পঞ্চগড়', 26.3411, 88.5542, [
      ['Panchagarh Sadar', 'পঞ্চগড় সদর'], ['Atwari', 'আটোয়ারী'], ['Boda', 'বোদা'],
      ['Debiganj', 'দেবীগঞ্জ'], ['Tetulia', 'তেঁতুলিয়া'],
    ]],
    ['Thakurgaon', 'ঠাকুরগাঁও', 26.0337, 88.4616, [
      ['Thakurgaon Sadar', 'ঠাকুরগাঁও সদর'], ['Baliadangi', 'বালিয়াডাঙ্গী'],
      ['Haripur', 'হরিপুর'], ['Pirganj', 'পীরগঞ্জ'], ['Ranisankail', 'রাণীশংকৈল'],
    ]],
  ]],

  ['Mymensingh', 'ময়মনসিংহ', 24.7471, 90.4203, [
    ['Mymensingh', 'ময়মনসিংহ', 24.7471, 90.4203, [
      ['Mymensingh Sadar', 'ময়মনসিংহ সদর'], ['Bhaluka', 'ভালুকা'], ['Dhobaura', 'ধোবাউড়া'],
      ['Fulbaria', 'ফুলবাড়ীয়া'], ['Gaffargaon', 'গফরগাঁও'], ['Gauripur', 'গৌরীপুর'],
      ['Haluaghat', 'হালুয়াঘাট'], ['Ishwarganj', 'ঈশ্বরগঞ্জ'], ['Muktagachha', 'মুক্তাগাছা'],
      ['Nandail', 'নান্দাইল'], ['Phulpur', 'ফুলপুর'], ['Tarakanda', 'তারাকান্দা'], ['Trishal', 'ত্রিশাল'],
    ]],
    ['Jamalpur', 'জামালপুর', 24.9375, 89.9372, [
      ['Jamalpur Sadar', 'জামালপুর সদর'], ['Baksiganj', 'বকশীগঞ্জ'], ['Dewanganj', 'দেওয়ানগঞ্জ'],
      ['Islampur', 'ইসলামপুর'], ['Madarganj', 'মাদারগঞ্জ'], ['Melandaha', 'মেলান্দহ'], ['Sarishabari', 'সরিষাবাড়ী'],
    ]],
    ['Netrokona', 'নেত্রকোণা', 24.8709, 90.7279, [
      ['Netrokona Sadar', 'নেত্রকোণা সদর'], ['Atpara', 'আটপাড়া'], ['Barhatta', 'বারহাট্টা'],
      ['Durgapur', 'দুর্গাপুর'], ['Kalmakanda', 'কলমাকান্দা'], ['Kendua', 'কেন্দুয়া'],
      ['Khaliajuri', 'খালিয়াজুরী'], ['Madan', 'মদন'], ['Mohanganj', 'মোহনগঞ্জ'], ['Purbadhala', 'পূর্বধলা'],
    ]],
    ['Sherpur', 'শেরপুর', 25.0205, 90.0153, [
      ['Sherpur Sadar', 'শেরপুর সদর'], ['Jhenaigati', 'ঝিনাইগাতী'], ['Nakla', 'নকলা'],
      ['Nalitabari', 'নালিতাবাড়ী'], ['Sreebardi', 'শ্রীবরদী'],
    ]],
  ]],
];

/** Ward/area level examples (division, district, upazila, areas). */
export const BD_AREAS = [
  ['Dhaka', 'Dhaka', 'Mohammadpur', [
    ['Mohammadpur Housing', 'মোহাম্মদপুর হাউজিং'], ['Adabor', 'আদাবর'], ['Shyamoli', 'শ্যামলী'],
    ['Tajmahal Road', 'তাজমহল রোড'], ['Iqbal Road', 'ইকবাল রোড'], ['Ring Road', 'রিং রোড'],
  ]],
  ['Dhaka', 'Dhaka', 'Mirpur', [
    ['Mirpur 1', 'মিরপুর ১'], ['Mirpur 2', 'মিরপুর ২'], ['Mirpur 10', 'মিরপুর ১০'],
    ['Mirpur 11', 'মিরপুর ১১'], ['Mirpur 12', 'মিরপুর ১২'], ['Kazipara', 'কাজীপাড়া'], ['Shewrapara', 'শেওড়াপাড়া'],
  ]],
  ['Dhaka', 'Dhaka', 'Gulshan', [['Gulshan 1', 'গুলশান ১'], ['Gulshan 2', 'গুলশান ২'], ['Banani', 'বনানী']]],
  ['Dhaka', 'Dhaka', 'Uttara', [
    ['Uttara Sector 3', 'উত্তরা সেক্টর ৩'], ['Uttara Sector 7', 'উত্তরা সেক্টর ৭'],
    ['Uttara Sector 10', 'উত্তরা সেক্টর ১০'], ['Airport', 'এয়ারপোর্ট'],
  ]],
  ['Dhaka', 'Dhaka', 'Dhanmondi', [['Dhanmondi 15', 'ধানমন্ডি ১৫'], ['Jigatola', 'জিগাতলা'], ['Kalabagan', 'কলাবাগান']]],
  ['Dhaka', 'Dhaka', 'Savar', [['Savar Bazar', 'সাভার বাজার'], ['Ashulia', 'আশুলিয়া'], ['Hemayetpur', 'হেমায়েতপুর']]],
  ['Chattogram', 'Chattogram', 'Panchlaish', [['Panchlaish', 'পাঁচলাইশ'], ['Chawkbazar', 'চকবাজার'], ['Muradpur', 'মুরাদপুর']]],
  ['Chattogram', 'Chattogram', 'Kotwali', [['Agrabad', 'আগ্রাবাদ'], ['Kotwali', 'কোতোয়ালি'], ['Firingee Bazar', 'ফিরিঙ্গি বাজার']]],
  ['Khulna', 'Khulna', 'Sonadanga', [['Sonadanga', 'সোনাডাঙ্গা'], ['Boyra', 'বয়রা'], ['Khalishpur', 'খালিশপুর']]],
  ['Rajshahi', 'Rajshahi', 'Boalia', [['Shaheb Bazar', 'সাহেব বাজার'], ['Uposhohor', 'উপশহর'], ['Alupatti', 'আলুপট্টি']]],
  ['Sylhet', 'Sylhet', 'Sylhet Sadar', [['Zindabazar', 'জিন্দাবাজার'], ['Ambarkhana', 'আম্বরখানা'], ['Subid Bazar', 'সুবিদবাজার']],
  ],
  ['Barishal', 'Barishal', 'Barishal Sadar', [['Natun Bazar', 'নতুন বাজার'], ['Band Road', 'বান্দ রোড'], ['Rupatoli', 'রূপাতলী']]],
  ['Rangpur', 'Rangpur', 'Rangpur Sadar', [['Jahaj Company', 'জাহাজ কোম্পানি'], ['Dhap', 'ধাপ'], ['Modern More', 'মডার্ন মোড়']]],
  ['Mymensingh', 'Mymensingh', 'Mymensingh Sadar', [['Charpara', 'চরপাড়া'], ['Ganginarpar', 'গাঙ্গিনারপাড়'], ['Kewatkhali', 'কেওয়াটখালী']]],
];

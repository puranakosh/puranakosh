#!/usr/bin/env python3
"""Idempotent T-12 Pilot Dataset seeder: 15 iconic 3-layer Indian heritage sites."""

from __future__ import annotations

import json
import os
from typing import Any

import psycopg

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "postgresql://puranakosh:change_me_local_only@localhost:5433/puranakosh_staging",
)

PILOT_SITES: list[dict[str, Any]] = [
    {
        "slug": "ramappa-temple",
        "name_en": "Ramappa Temple (Rudreswara Temple)",
        "name_local": "రామప్ప దేవాలయం",
        "asi_p1371_id": "N-TS-1",
        "state": "Telangana",
        "district": "Mulugu",
        "lat": 18.2594,
        "lon": 79.9433,
        "style": "Kakatiya Vesara",
        "period": "1213 CE",
        "dynasty": "Kakatiya",
        "asi_summary": "Constructed in 1213 CE during the reign of Kakatiya monarch Ganapati Deva by his general Recherla Rudra. Engineered with sandbox foundations and porous floating bricks for the vimana roof, and inscribed as a UNESCO World Heritage Site in 2021.",
        "inscription": ("Telugu", "Sanskrit & Telugu", "1213 CE", "Ganapati Deva / Recherla Rudra", "Recherla Rudra consecration pillar inscription at Palampet", "Records the founding of the Rudreswara shrine at Palampet in Saka 1135 (1213 CE) and land endowments by general Recherla Rudra.", "Hyderabad Archaeological Series No. 3 (Palampet Inscription)"),
        "deity": "Lord Shiva (Ramalingeswara)",
        "purana": "Local Telugu temple tradition uniquely remembers the shrine after its chief sculptor Ramappa rather than the presiding deity or royal patron, celebrating the rhythmic madanika bracket figures carved in black dolerite.",
        "vedic": ("Agama", "Shaiva Agama & Pratima Lakshana", "Temple Iconography Tradition", "Pillar and bracket madanika sculptures align with classical Natya Shastra and Shaiva Agamic canons."),
        "correlation": "Epigraphic dating of 1213 CE on the Palampet pillar directly anchors the architectural transition of Kakatiya sandbox engineering and dolerite sculpture.",
        "citation": ("Annual Report of the Archaeological Department of H.E.H. the Nizam's Dominions (1914–15)", "Yazdani, Ghulam", 1916, "Palampet Temples", None),
    },
    {
        "slug": "alampur-navabrahma-temples",
        "name_en": "Alampur Navabrahma & Jogulamba Temples",
        "name_local": "అలంపూర్ నవబ్రహ్మ & జోగులాంబ దేవాలయాలు",
        "asi_p1371_id": "N-TS-14",
        "state": "Telangana",
        "district": "Jogulamba Gadwal",
        "lat": 15.8781,
        "lon": 78.1356,
        "style": "Badami Chalukya Nagara",
        "period": "7th–8th Century CE",
        "dynasty": "Badami Chalukya",
        "asi_summary": "Cluster of nine early Nagara sandstone Shiva temples on the western bank of the Tungabhadra river, erected under Badami Chalukya rulers Vijayaditya and Vikramaditya II.",
        "inscription": ("Telugu-Kannada", "Sanskrit", "713 CE", "Vijayaditya Satyasraya", "Alampur Svarga Brahma prasasti", "Records the construction of the enclosure wall and temple endowments at Hatampura (Alampur) during the reign of Chalukya king Vijayaditya.", "Epigraphia Indica Vol. XXXV / ASI Southern Circle"),
        "deity": "Lord Shiva (Navabrahma) & Goddess Jogulamba",
        "purana": "Revered as the Western Gateway (Paschima Dwara) of Srisailam and counted among the Ashtadasha (18) Maha Shakti Peethas, where Sati's upper teeth are believed to have fallen.",
        "vedic": ("Purana", "Skanda Purana (Srisaila Khanda)", "Paschima Dwara Mahatmya", "Links Alampur ritually to the wider Srisailam sacred geography on the Tungabhadra."),
        "correlation": "Chalukyan epigraphy confirms Alampur as an early 7th-century northern-style Nagara laboratory in the Deccan, paralleling its long-standing Shakti Peetha and Srisailam gateway traditions.",
        "citation": ("Antiquities of Alampur", "Archaeological Department of Hyderabad", 1939, "Navabrahma Group", None),
    },
    {
        "slug": "srisailam-mallikarjuna-temple",
        "name_en": "Srisailam Mallikarjuna Swamy Temple",
        "name_local": "శ్రీశైలం మల్లికార్జున స్వామి దేవాలయం",
        "asi_p1371_id": None,
        "state": "Andhra Pradesh",
        "district": "Nandyal",
        "lat": 16.0744,
        "lon": 78.8686,
        "style": "Dravida / Vijayanagara",
        "period": "2nd Century CE – 16th Century CE",
        "dynasty": "Satavahana, Reddy & Vijayanagara",
        "asi_summary": "Hilltop fortified temple complex in the Nallamala hills overlooking the Krishna river; monumental prakara walls with narrative stone reliefs were expanded under Reddy kings and Vijayanagara emperors Harihara II and Krishnadevaraya.",
        "inscription": ("Telugu", "Sanskrit & Telugu", "1405 CE", "Harihara II", "Srisailam Mukhamandapa copper-plate & stone record", "Records the construction of the mukhamandapa and step-way endowments to Sriparvata Mallikarjuna.", "South Indian Inscriptions Vol. XVI"),
        "deity": "Lord Shiva (Mallikarjuna) & Goddess Bhramaramba",
        "purana": "One of the rarest pilgrimage centers in India that is simultaneously one of the 12 Jyotirlingas and one of the 18 Maha Shakti Peethas, narrated extensively in the Srisaila Khanda.",
        "vedic": ("Purana", "Shiva Purana & Skanda Purana", "Kotirudra Samhita / Srisaila Khanda", "Identifies Sriparvata as the abode of Mallikarjuna Jyotirlinga and Bhramaramba Devi."),
        "correlation": "References to Sriparvata appear from Satavahana-era Nasik inscriptions (2nd c. CE) through Kakatiya and Vijayanagara grants, confirming continuous sacred occupation for nearly two millennia.",
        "citation": ("South Indian Inscriptions, Vol. XVI", "Archaeological Survey of India", 1962, "Vijayanagara Inscriptions of Srisailam", None),
    },
    {
        "slug": "draksharama-bhimeswara-temple",
        "name_en": "Draksharama Bhimeswara Swamy Temple",
        "name_local": "ద్రాక్షారామం భీమేశ్వర స్వామి దేవాలయం",
        "asi_p1371_id": "N-AP-15",
        "state": "Andhra Pradesh",
        "district": "Dr. B.R. Ambedkar Konaseema",
        "lat": 16.7927,
        "lon": 82.0637,
        "style": "Eastern Chalukya",
        "period": "9th–10th Century CE",
        "dynasty": "Eastern Chalukya",
        "asi_summary": "Two-storeyed limestone and brick shrine built by Eastern Chalukya ruler Chalukya Bhima I (892–921 CE), housing a towering 14-foot sphatika-tinted Shiva Lingam accessible from the upper sanctum gallery.",
        "inscription": ("Telugu", "Telugu & Sanskrit", "11th–12th Century CE", "Kulottunga Chola I & Eastern Chalukyas", "Draksharama Pillar Epigraphs", "Over 300 inscriptions on the temple walls and pillars record royal grants, lamp donations, and guilds across the Godavari delta.", "South Indian Inscriptions Vol. IV (Nos. 1005–1385)"),
        "deity": "Lord Shiva (Bhimeswara) & Goddess Manikyamba",
        "purana": "Celebrated as Dakshina Kashi, one of the five Pancharama Kshetras formed from fragments of the Tarakasura Atmalinga, and an Ashtadasha Shakti Peetha (Manikyamba Devi).",
        "vedic": ("Purana", "Skanda Purana (Bhimeswara Purana)", "Pancharama Mahatmya", "Connects Draksharama with Amararama, Somarama, Ksheerarama, and Kumararama across coastal Andhra."),
        "correlation": "One of the richest single-site epigraphic archives in Andhra Pradesh (SII Vol. IV), demonstrating how Eastern Chalukya and Chola patronage sustained the Pancharama circuit.",
        "citation": ("South Indian Inscriptions, Vol. IV", "Krishna Sastri, H. (ASI)", 1923, "Draksharama Inscriptions", None),
    },
    {
        "slug": "warangal-fort",
        "name_en": "Warangal Fort & Kakatiya Kala Thoranam",
        "name_local": "వరంగల్ కోట & కాకతీయ కళా తోరణం",
        "asi_p1371_id": "N-TS-2",
        "state": "Telangana",
        "district": "Warangal",
        "lat": 17.9557,
        "lon": 79.6152,
        "style": "Kakatiya",
        "period": "12th–13th Century CE",
        "dynasty": "Kakatiya",
        "asi_summary": "Concentric circular mud and granite citadel of Orugallu (Ekashila Nagaram) built under Ganapati Deva and Queen Rudrama Devi, centered around the four monumental carved granite Kakatiya Kala Thoranam gateways of the Swayambhu Shiva complex.",
        "inscription": ("Telugu", "Sanskrit & Telugu", "12th–13th Century CE", "Ganapati Deva & Rudrama Devi", "Warangal Fort Swayambhu Shrine Records", "Documents the layout of the royal capital Orugallu, civic tanks, and endowments to the central Swayambhu Shiva temple.", "Epigraphia Andhrica / Hyderabad Archaeological Series"),
        "deity": "Lord Shiva (Swayambhu)",
        "purana": "Tradition holds that the capital was laid out around a self-manifested (Swayambhu) Shiva Lingam on a single monolithic hillock (Ekashila), symbolizing cosmic protection over the Kakatiya realm.",
        "vedic": ("Vastu", "Shilpa & Vastu Shastra Urbanism", "Concentric Mandala Plan", "Concentric fortifications mirror classical mandala town-planning principles centered on the main shrine."),
        "correlation": "Archaeological excavations of the central Swayambhu complex corroborate medieval Telugu literary accounts of Orugallu's radial urban planning and defensive hydraulics.",
        "citation": ("Annual Report of the Archaeological Department of H.E.H. the Nizam's Dominions", "Yazdani, Ghulam", 1918, "Warangal Fort Excavations", None),
    },
    {
        "slug": "hampi-group-of-monuments",
        "name_en": "Hampi Group of Monuments (Virupaksha & Vittala)",
        "name_local": "ಹಂಪಿ ಸ್ಮಾರಕಗಳ ಸಮೂಹ",
        "asi_p1371_id": "N-KA-B1",
        "state": "Karnataka",
        "district": "Vijayanagara",
        "lat": 15.3350,
        "lon": 76.4600,
        "style": "Vijayanagara Dravida",
        "period": "14th–16th Century CE",
        "dynasty": "Vijayanagara",
        "asi_summary": "Capital of the Vijayanagara Empire along the boulder-strewn Tungabhadra valley, encompassing the living Virupaksha Temple, the Vittala complex with its iconic stone chariot and musical pillars, and royal hydraulic networks (UNESCO World Heritage Site).",
        "inscription": ("Kannada", "Kannada & Sanskrit", "1509 CE", "Krishnadevaraya", "Virupaksha Temple Coronation Inscription", "Records Emperor Krishnadevaraya's coronation gifts, the Ranga Mandapa, and the grand eastern gopuram at Hampi.", "Epigraphia Indica Vol. I / South Indian Inscriptions Vol. IV"),
        "deity": "Lord Shiva (Virupaksha / Pampapati) & Lord Vishnu (Vittala)",
        "purana": "Identified in sacred geography with Kishkindha of the Valmiki Ramayana—featuring Anjanadri Hill, Rishyamuka, and Pampa Sarovar—and the Pampa Mahatmya describing Parvati's penance as Pampa.",
        "vedic": ("Itihasa", "Valmiki Ramayana", "Kishkindha Kanda", "Situates the meeting of Rama, Hanuman, and Sugriva across the Tungabhadra boulder hills around Pampa."),
        "correlation": "Pre-Vijayanagara 7th-century shrines at Hemakuta hill prove Pampa-tirtha was an established pilgrimage center centuries before Harihara I and Bukka I founded the imperial capital in 1336 CE.",
        "citation": ("A Forgotten Empire (Vijayanagar)", "Sewell, Robert", 1900, "Hampi Ruins & Epigraphy", None),
    },
    {
        "slug": "badami-cave-temples",
        "name_en": "Badami Cave Temples (Vatapi)",
        "name_local": "ಬಾದಾಮಿ ಗುಹಾಂತರ ದೇವಾಲಯಗಳು",
        "asi_p1371_id": "N-KA-D4",
        "state": "Karnataka",
        "district": "Bagalkot",
        "lat": 15.9182,
        "lon": 75.6852,
        "style": "Early Western Chalukya Rock-Cut",
        "period": "6th Century CE",
        "dynasty": "Badami Chalukya",
        "asi_summary": "Four monumental rock-cut sandstone cave temples overlooking Agastya Tirtha tank—dedicated to Shiva (Cave 1), Vishnu (Caves 2 & 3), and Jain Tirthankaras (Cave 4)—carved at the early Chalukya capital of Vatapi.",
        "inscription": ("Kannada", "Sanskrit", "578 CE", "Mangalesha", "Badami Cave 3 Pillar Inscription (Saka 500)", "One of the earliest securely dated Hindu cave-temple inscriptions in India, recording the completion of the grand Vaishnava cave in Saka 500 (578 CE) by Mangalesha.", "Indian Antiquary Vol. III & VI / Epigraphia Indica"),
        "deity": "Lord Shiva (Nataraja), Lord Vishnu (Trivikrama) & Jain Tirthankaras",
        "purana": "Local Puranic lore associates ancient Vatapi with Sage Agastya's encounter with the asuras Vatapi and Ilvala, giving the sacred reservoir below the cliffs the name Agastya Tirtha.",
        "vedic": ("Itihasa", "Mahabharata & Valmiki Ramayana", "Vana Parva / Aranya Kanda", "Recounts Sage Agastya's southern journey and the Vatapi episode."),
        "correlation": "The 578 CE Saka-dated inscription in Cave 3 provides a bedrock chronological anchor for Indian art history, demonstrating simultaneous royal patronage of Shaiva, Vaishnava, and Jain traditions.",
        "citation": ("Report on the First Season's Operations in the Belgam and Kaladgi Districts", "Burgess, James (ASI)", 1874, "Badami Caves", None),
    },
    {
        "slug": "pattadakal-group-of-monuments",
        "name_en": "Pattadakal Group of Monuments",
        "name_local": "ಪಟ್ಟದಕಲ್ಲು ಸ್ಮಾರಕಗಳು",
        "asi_p1371_id": "N-KA-D15",
        "state": "Karnataka",
        "district": "Bagalkot",
        "lat": 15.9483,
        "lon": 75.8165,
        "style": "Badami Chalukya (Nagara & Dravida Synthesis)",
        "period": "7th–8th Century CE",
        "dynasty": "Badami Chalukya",
        "asi_summary": "Royal coronation site (Kisuvolal) on the Malaprabha river uniting Northern Nagara and Southern Dravida temple forms side by side, crowned by Queen Lokamahadevi's Virupaksha Temple (c. 740 CE) (UNESCO World Heritage Site).",
        "inscription": ("Kannada", "Kannada", "c. 740 CE", "Vikramaditya II / Queen Lokamahadevi", "Virupaksha Temple Gateway Inscription", "Names master architect Gunda (Anivaritachari) and records the temple's construction to celebrate Vikramaditya II's victories over Kanchipuram.", "Indian Antiquary Vol. X / Epigraphia Indica Vol. III"),
        "deity": "Lord Shiva (Virupaksha & Mallikarjuna)",
        "purana": "Venerated as the royal coronation seat (Pattada Kisuvolal) where Chalukya kings were anointed amidst Vedic and Shaiva rituals, its pillars richly carved with Ramayana and Mahabharata narrative friezes.",
        "vedic": ("Itihasa", "Ramayana & Mahabharata", "Sculptural Narrative Friezes", "Interior columns of Virupaksha and Papanatha temples bear labelled sculptural panels of epic episodes."),
        "correlation": "Epigraphs at Pattadakal uniquely preserve the names and titles of individual 8th-century Indian master architects (sutradharis), linking Kanchipuram's Kailasanatha directly to Deccan Dravida design.",
        "citation": ("Epigraphia Indica, Vol. III", "Fleet, J.F. (ASI)", 1894, "Pattadakal Pillar Inscriptions", None),
    },
    {
        "slug": "mahabalipuram-monuments",
        "name_en": "Mahabalipuram (Mamallapuram) Group of Monuments",
        "name_local": "மாமல்லபுரம் நினைவுச்சின்னங்கள்",
        "asi_p1371_id": "N-TN-C1",
        "state": "Tamil Nadu",
        "district": "Chengalpattu",
        "lat": 12.6165,
        "lon": 80.1927,
        "style": "Pallava Rock-Cut & Structural Dravida",
        "period": "7th–8th Century CE",
        "dynasty": "Pallava",
        "asi_summary": "Coastal granite sanctuary created under Pallava kings Narasimhavarman I (Mamalla) and Rajasimha, featuring the monolithic Pancha Rathas, open-air Descent of the Ganges relief, and the structural Shore Temple (UNESCO World Heritage Site).",
        "inscription": ("Pallava Grantha", "Sanskrit", "7th–8th Century CE", "Narasimhavarman I & Rajasimha", "Dharmaraja Ratha & Shore Temple Grantha Epigraphs", "Inscribes royal birudas (titles) such as Sri Narasimha, Atyantakama, and Rajasimha directly onto the granite monoliths.", "South Indian Inscriptions Vol. I"),
        "deity": "Lord Shiva (Shore Temple) & Lord Vishnu (Mahishasuramardini / Varaha)",
        "purana": "Known as Thirukadalmallai in the Divya Prabandham hymns of Bhutathalvar and Tirumangai Alvar, and famed for the giant bas-relief interpreted as both Bhagiratha's penance (Descent of Ganga) and Arjuna's penance (Kiratarjuniya).",
        "vedic": ("Itihasa & Bhakti", "Mahabharata & Nalayira Divya Prabandham", "Vana Parva / Periya Thirumoli", "Connects the relief sculpture with Kiratarjuniya and the port town with Vaishnava Alvar devotion."),
        "correlation": "Mamallapuram captures the exact archaeological transition in South India from excavated cave shrines and monolithic rathas to free-standing structural stone temples.",
        "citation": ("South Indian Inscriptions, Vol. I", "Hultzsch, E. (ASI)", 1890, "Pallava Inscriptions of Mamallapuram", None),
    },
    {
        "slug": "rameswaram-ramanathaswamy-temple",
        "name_en": "Rameswaram Ramanathaswamy Temple",
        "name_local": "இராமேஸ்வரம் இராமநாதசுவாமி கோயில்",
        "asi_p1371_id": None,
        "state": "Tamil Nadu",
        "district": "Ramanathapuram",
        "lat": 9.2881,
        "lon": 79.3174,
        "style": "Pandya–Sethupathi Dravida",
        "period": "12th–17th Century CE",
        "dynasty": "Pandya & Setupati of Ramnad",
        "asi_summary": "Island temple complex on Pamban Island renowned for the longest pillared temple corridor (prakaram) in India—over 1,200 carved granite pillars expanded largely under the Setupati rulers of Ramnad.",
        "inscription": ("Tamil", "Tamil", "12th–17th Century CE", "Pandya & Setupati Rulers", "Rameswaram Corridor & Grant Inscriptions", "Documents coastal endowments, maritime pilgrim protection, and sequential expansion of the three concentric prakarams.", "Annual Report on South-Indian Epigraphy"),
        "deity": "Lord Shiva (Ramanathaswamy)",
        "purana": "Both a Jyotirlinga and the southern pillar of the pan-Indian Char Dham; tradition holds that Lord Rama consecrated the sand lingam here after the Lanka war, alongside the Vishwalingam brought by Hanuman from Kailasa.",
        "vedic": ("Itihasa & Purana", "Valmiki Ramayana & Skanda Purana", "Yuddha Kanda / Setu Mahatmya", "Links Rama Setu (Adam's Bridge) and Setubandha Rameswaram as a supreme tirtha."),
        "correlation": "Medieval Chola, Pandya, and Setupati records show how Rameswaram functioned as a pan-Indian pilgrimage terminus linked ritually with Kashi across the subcontinent.",
        "citation": ("Lists of the Antiquarian Remains in the Presidency of Madras", "Sewell, Robert (ASI)", 1882, "Vol. I (Madura & Ramnad — Rameswaram)", None),
    },
    {
        "slug": "sarnath-archaeological-site",
        "name_en": "Sarnath Archaeological Site & Dhamek Stupa",
        "name_local": "सारनाथ पुरातत्व स्थल एवं धमेख स्तूप",
        "asi_p1371_id": "N-UP-V1",
        "state": "Uttar Pradesh",
        "district": "Varanasi",
        "lat": 25.3811,
        "lon": 83.0214,
        "style": "Mauryan & Gupta Buddhist",
        "period": "3rd Century BCE – 12th Century CE",
        "dynasty": "Maurya, Kushana, Gupta & Gahadavala",
        "asi_summary": "Excavated monastic complex of Rishipatana (Mrigadava) housing the Ashokan Pillar Schism Edict, the Lion Capital (India's National Emblem), and the monumental cylindrical Gupta-era Dhamek Stupa.",
        "inscription": ("Brahmi", "Prakrit", "c. 250 BCE", "Emperor Ashoka", "Sarnath Ashokan Pillar Schism Edict", "Orders unity within the Buddhist Sangha at Sarnath and warns against schism in clear Mauryan Brahmi.", "Corpus Inscriptionum Indicarum Vol. I (Hultzsch, 1925)"),
        "deity": "Gautama Buddha (Dharmachakra Pravartana)",
        "purana": "Venerated as the Deer Park (Isipatana / Mrigadava) where Gautama Buddha delivered his first sermon (Dharmachakra Pravartana Sutta) setting the Wheel of Dharma in motion.",
        "vedic": ("Buddhist Canon", "Samyutta Nikaya & Vinaya Pitaka", "Dhammacakkappavattana Sutta", "Records the Buddha's first discourse to the five ascetics at Isipatana near Varanasi."),
        "correlation": "Archaeological layers from Mauryan polished sandstone to Gupta stone carvings (e.g., the 5th-c. Preaching Buddha) confirm continuous monastic occupation for over 1,400 years.",
        "citation": ("Corpus Inscriptionum Indicarum, Vol. I: Inscriptions of Asoka", "Hultzsch, E. (ASI)", 1925, "Sarnath Pillar Edict", None),
    },
    {
        "slug": "puri-jagannath-temple",
        "name_en": "Shree Jagannatha Temple, Puri",
        "name_local": "ଶ୍ରୀ ଜଗନ୍ନାଥ ମନ୍ଦିର, ପୁରୀ",
        "asi_p1371_id": "N-OR-1",
        "state": "Odisha",
        "district": "Puri",
        "lat": 19.8049,
        "lon": 85.8179,
        "style": "Kalinga Rekha Deula",
        "period": "12th Century CE",
        "dynasty": "Eastern Ganga",
        "asi_summary": "Towering 65-meter Kalinga rekha deula rebuilt in the 12th century CE by Eastern Ganga emperor Anantavarman Chodaganga Deva and completed under Anangabhima Deva III, crowned by the Nilachakra.",
        "inscription": ("Odia / Devanagari", "Sanskrit", "1135–1198 CE", "Anantavarman Chodaganga Deva", "Dasgoba & Nagari Copper-Plate Grants", "Explicitly credit Chodaganga Deva with building the great temple of Purushottama on the seashore at Puri.", "Epigraphia Indica Vol. XXVIII & XXXI"),
        "deity": "Lord Jagannatha, Balabhadra & Subhadra",
        "purana": "Eastern pillar of the Char Dham and sacred Purushottama Kshetra, where the wooden (Daru Brahma) deities undergo periodic renewal (Nabakalebara) and the annual Ratha Yatra procession.",
        "vedic": ("Purana", "Skanda Purana (Utkala Khanda)", "Purushottama Kshetra Mahatmya", "Narrates King Indradyumna's founding of the wooden murtis of Nilamadhava / Jagannatha."),
        "correlation": "Eastern Ganga copper-plates and the Madala Panji temple chronicle converge on 12th-century monumental reconstruction over an older coastal Purushottama-Nilamadhava shrine.",
        "citation": ("Epigraphia Indica, Vol. XXVIII", "Sircar, D.C. (ASI)", 1949, "Nagari Plates of Anangabhima III", None),
    },
    {
        "slug": "khajuraho-group-of-monuments",
        "name_en": "Khajuraho Group of Monuments",
        "name_local": "खजुराहो स्मारक समूह",
        "asi_p1371_id": "N-MP-1",
        "state": "Madhya Pradesh",
        "district": "Chhatarpur",
        "lat": 24.8520,
        "lon": 79.9217,
        "style": "Chandela Nagara",
        "period": "950–1050 CE",
        "dynasty": "Chandela",
        "asi_summary": "Ensemble of sandstone Hindu and Jain Nagara temples built under Chandela rulers Yashovarman, Dhanga, and Vidyadhara, exemplified by the Kandariya Mahadeva and Lakshmana temples (UNESCO World Heritage Site).",
        "inscription": ("Nagari", "Sanskrit", "954 CE", "Yashovarman & Dhanga", "Khajuraho Lakshmana Temple Inscription (VS 1011)", "Records the installation of the Vaikuntha Vishnu image and royal Chandela genealogy in Vikrama Samvat 1011 (954 CE).", "Epigraphia Indica Vol. I (Kielhorn, 1892)"),
        "deity": "Lord Shiva (Kandariya Mahadeva), Lord Vishnu (Lakshmana) & Jain Tirthankaras",
        "purana": "Architecture embodies the cosmic mountain (Meru) rising through clustered urushringa spires while integrating all four purusharthas (dharma, artha, kama, moksha) in sculptural harmony.",
        "vedic": ("Agama & Shilpa", "Pancharatra & Shaiva Siddhanta", "Temple Mandala Cosmology", "Sanctum layouts follow Vaikuntha Chaturmurti and Sadashiva theological diagrams."),
        "correlation": "Dated Chandela stone inscriptions in Epigraphia Indica Vol. I pinpoint the intense 100-year architectural flowering between 950 and 1050 CE.",
        "citation": ("Epigraphia Indica, Vol. I", "Kielhorn, F. (ASI)", 1892, "Inscriptions from Khajuraho", None),
    },
    {
        "slug": "ellora-caves-kailasa",
        "name_en": "Ellora Caves & Kailasa Temple (Cave 16)",
        "name_local": "वेरूळ लेणी आणि कैलास मंदिर",
        "asi_p1371_id": "N-MH-A1",
        "state": "Maharashtra",
        "district": "Chhatrapati Sambhajinagar",
        "lat": 20.0268,
        "lon": 75.1771,
        "style": "Rashtrakuta Monolithic Rock-Cut",
        "period": "6th–10th Century CE",
        "dynasty": "Kalachuri, Chalukya & Rashtrakuta",
        "asi_summary": "34 Buddhist, Hindu, and Jain rock-cut sanctuaries carved into the Charanandri basalt escarpment, crowned by Cave 16 (Kailasa)—the world's largest monolithic excavation carved top-down under Rashtrakuta king Krishna I (UNESCO World Heritage Site).",
        "inscription": ("Siddhamatrika / Nagari", "Sanskrit", "812 CE", "Karka II (referencing Krishna I)", "Baroda Copper-Plate Grant (Saka 734)", "Praises Rashtrakuta monarch Krishna I for excavating the marvelous stone temple of Shiva at Elapura (Ellora) that astonished even the gods.", "Indian Antiquary Vol. XII"),
        "deity": "Lord Shiva (Kailasanatha), Buddha & Jain Tirthankaras",
        "purana": "Conceived as a literal stone realization of Mount Kailasa in the Himalayas, flanked by monumental reliefs of Ravana shaking Kailasa (Ravananugraha) and full Ramayana and Mahabharata narrative registers.",
        "vedic": ("Purana & Itihasa", "Shiva Purana, Ramayana & Mahabharata", "Kailasa Cosmology", "Translates the Himalayan abode of Shiva into a free-standing basalt temple excavated from living rock."),
        "correlation": "Ellora's three contiguous religious zones (Buddhist Caves 1–12, Hindu 13–29, Jain 30–34) provide direct archaeological evidence of multi-faith coexistence along ancient Deccan trade routes.",
        "citation": ("Report on the Elura Cave Temples and the Brahmanical and Jaina Caves in Western India", "Burgess, James (ASI)", 1883, "Cave XVI — Kailasa", None),
    },
    {
        "slug": "ajanta-caves",
        "name_en": "Ajanta Caves",
        "name_local": "अजिंठा लेणी",
        "asi_p1371_id": "N-MH-A2",
        "state": "Maharashtra",
        "district": "Chhatrapati Sambhajinagar",
        "lat": 20.5519,
        "lon": 75.7033,
        "style": "Satavahana & Vakataka Rock-Cut",
        "period": "2nd Century BCE – 5th Century CE",
        "dynasty": "Satavahana & Vakataka",
        "asi_summary": "30 horseshoe-curved basalt Buddhist chaityas and viharas along the Waghora river gorge, preserving India's finest ancient tempera wall paintings created primarily during the 5th-century Vakataka reign of Emperor Harishena (UNESCO World Heritage Site).",
        "inscription": ("Box-headed Brahmi", "Sanskrit", "c. 475 CE", "Harishena (Minister Varahadeva)", "Ajanta Cave 16 Vakataka Inscription", "Records the dedication of the rock-cut dwelling (Cave 16) by Varahadeva, minister of Vakataka monarch Harishena, praising its painted halls and cisterns.", "Corpus Inscriptionum Indicarum Vol. V (Mirashi, 1963)"),
        "deity": "Gautama Buddha & Bodhisattvas (Padmapani, Vajrapani)",
        "purana": "Murals visually narrate the Jataka tales of the Buddha's previous lives (Vessantara, Mahajanaka, Shibi, Chhaddanta) alongside courtly life of classical 5th-century India.",
        "vedic": ("Buddhist Literature", "Jataka Tales & Avadana Literature", "Cave 1, 2, 16 & 17 Narrative Cycles", "Preserves classical visual storytelling of ethical perfection (paramitas) in natural mineral pigments."),
        "correlation": "Vakataka box-headed Brahmi inscriptions in Caves 16, 17, and 26 tightly date the classical Mahayana mural phase to the late 5th century CE.",
        "citation": ("Corpus Inscriptionum Indicarum, Vol. V: Inscriptions of the Vakatakas", "Mirashi, V.V. (ASI)", 1963, "Ajanta Cave XVI Inscription", None),
    },
]


def upsert_pilot_site(cur: psycopg.Cursor[Any], item: dict[str, Any]) -> tuple[str, bool]:
    cur.execute(
        """
        SELECT id::text FROM sites
        WHERE slug = %s
           OR (%s IS NOT NULL AND asi_p1371_id = %s)
           OR LOWER(name_en) = LOWER(%s)
        LIMIT 1
        """,
        (item["slug"], item["asi_p1371_id"], item["asi_p1371_id"], item["name_en"]),
    )
    row = cur.fetchone()
    if row:
        return row[0], False

    cur.execute(
        """
        INSERT INTO sites (
            slug, name_en, name_local, asi_p1371_id, state, district,
            geom, protection_status, architectural_style
        )
        VALUES (
            %s, %s, %s, %s, %s, %s,
            ST_SetSRID(ST_MakePoint(%s, %s), 4326),
            'ASI_PROTECTED', %s
        )
        RETURNING id::text
        """,
        (
            item["slug"], item["name_en"], item["name_local"], item["asi_p1371_id"],
            item["state"], item["district"], item["lon"], item["lat"], item["style"],
        ),
    )
    return cur.fetchone()[0], True


def main() -> None:
    enriched = skipped = created_sites = 0
    with psycopg.connect(DATABASE_URL) as conn:
        with conn.cursor() as cur:
            for item in PILOT_SITES:
                site_id, created = upsert_pilot_site(cur, item)
                if created:
                    created_sites += 1

                cur.execute(
                    "SELECT 1 FROM rag_chunks WHERE site_id = %s AND metadata_jsonb->>'pilot_seed' = 'T-12' LIMIT 1",
                    (site_id,),
                )
                if cur.fetchone():
                    skipped += 1
                    continue

                c_title, c_author, c_year, c_vol, c_url = item["citation"]
                cur.execute(
                    "SELECT id::text FROM citations WHERE source_title = %s AND COALESCE(volume_page, '') = COALESCE(%s, '') LIMIT 1",
                    (c_title, c_vol),
                )
                c_row = cur.fetchone()
                if c_row:
                    citation_id = c_row[0]
                else:
                    cur.execute(
                        "INSERT INTO citations (source_title, author_or_org, publication_year, volume_page, url, is_public_domain) VALUES (%s, %s, %s, %s, %s, TRUE) RETURNING id::text",
                        (c_title, c_author, c_year, c_vol, c_url),
                    )
                    citation_id = cur.fetchone()[0]

                cur.execute(
                    "INSERT INTO asi_records (site_id, period_bce_ce, dynasty, excavation_summary, conservation_notes, verification_tier, copyright_status) VALUES (%s, %s, %s, %s, %s, 'ASI & Epigraphy Curated (T-12)', 'public_domain_summary')",
                    (site_id, item["period"], item["dynasty"], item["asi_summary"], f"Pilot T-12 verified record ({item['style']})."),
                )

                script, lang, date_ce, ruler, trans_iast, trans_en, vol_ref = item["inscription"]
                cur.execute(
                    "INSERT INTO inscriptions (site_id, script, language, date_ce, ruler, transcript_original, transliteration_iast, translation_en, bharatshri_url, volume_ref) VALUES (%s, %s, %s, %s, %s, NULL, %s, %s, NULL, %s)",
                    (site_id, script, lang, date_ce, ruler, trans_iast, trans_en, vol_ref),
                )

                cur.execute(
                    "INSERT INTO sthala_puranas (site_id, deity_primary, narrative_summary, manuscript_source, language, verification_tier) VALUES (%s, %s, %s, %s, 'Sanskrit / Regional Tradition', 'Curated Sthala Purana (T-12)')",
                    (site_id, item["deity"], item["purana"], item["vedic"][1]),
                )

                corpus_type, text_name, canto_verse, rel_note = item["vedic"]
                cur.execute(
                    "INSERT INTO vedic_puranic_links (site_id, corpus_type, text_name, canto_chapter_verse, relation_note) VALUES (%s, %s, %s, %s, %s)",
                    (site_id, corpus_type, text_name, canto_verse, rel_note),
                )

                chunks = [
                    ("asi_and_epigraphy", f"{item['name_en']} ({item['period']}, {item['dynasty']}): {item['asi_summary']} Key epigraph ({vol_ref}): {trans_en}", {"layer": 1, "pilot_seed": "T-12", "dynasty": item["dynasty"]}),
                    ("sthala_purana_and_vedic", f"{item['name_en']} — {item['deity']}: {item['purana']} Textual link: {text_name} ({canto_verse}).", {"layer": 2, "pilot_seed": "T-12", "deity": item["deity"]}),
                    ("scholarly_correlation", f"Scholarly correlation for {item['name_en']}: {item['correlation']}", {"layer": 3, "pilot_seed": "T-12"}),
                ]
                for layer_type, content_text, meta in chunks:
                    cur.execute(
                        "INSERT INTO rag_chunks (site_id, layer_type, content_text, citation_id, metadata_jsonb) VALUES (%s, %s, %s, %s, %s::jsonb)",
                        (site_id, layer_type, content_text, citation_id, json.dumps(meta)),
                    )
                enriched += 1
        conn.commit()
    print(f"Done. T-12 Pilot sites enriched: {enriched} (new sites created: {created_sites}, already seeded: {skipped})")


if __name__ == "__main__":
    main()

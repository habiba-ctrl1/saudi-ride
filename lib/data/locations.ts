// Static content for city location pages — single source of truth for
// app/(marketing)/locations/[city]/page.tsx AND app/sitemap.ts (LOCATIONS).
export const CITY_DETAILS: Record<string, { name: string, nameAr: string, image: string, tagline: string, description: string, attractions: { name: string, dist: string }[], tips: string[], tldr?: string, tldrFacts?: { label: string, value: string }[], faqs?: { question: string, answer: string, category?: string }[], testimonials?: { quote: string, author: string, location: string, trip: string }[], assurances?: { title: string, desc: string }[], relatedLinks?: { href: string, label: string }[] }> = {
  makkah: {
    name: "Makkah",
    nameAr: "مكة المكرمة",
    image: "/locations/makkah-hero.webp",
    tagline: "The Holiest City on Earth",
    description: "Book a private transfer in Makkah for Umrah, Hajj, Ziyarat, or onward travel. We arrange Masjid Al-Haram drop-offs through our partner network, return transfers to Jeddah Airport (about 80 km, around 1 hour), and Makkah to Madinah journeys (~430 km, ~4–5 hours). Prayer-time and rest stops are always included, and drivers know the road-closure points around the Haram during Salah.",
    tldr: "Taxi Saudi Arabia arranges 24/7 private transfer service in Makkah — Masjid al-Haram hotel drop-offs, return transfers to Jeddah Airport (~80 km, ~1 hour), and Makkah to Madinah journeys (~430 km, ~4–5 hours). Prayer stops and luggage help included.",
    tldrFacts: [
      { label: "To Jeddah Airport", value: "~80 km · ~1 hr" },
      { label: "To Madinah", value: "~430 km · ~4–5 hr" },
      { label: "To Taif", value: "~90 km · ~1 hr 10" },
      { label: "Pricing", value: "Quoted on WhatsApp" }
    ],
    attractions: [
      { name: "Al-Masjid Al-Haram (Kaaba)", dist: "0 km" },
      { name: "Jabal Al-Nour (Cave of Hira)", dist: "5 km" },
      { name: "Jabal Thawr", dist: "4 km" },
      { name: "Mina & Arafat", dist: "8–15 km" },
      { name: "Jeddah Airport (JED)", dist: "~80 km" },
      { name: "Madinah (Masjid an-Nabawi)", dist: "~430 km" }
    ],
    tips: [
      "Vehicle access near Masjid Al-Haram may be restricted during peak prayer times — your driver will know the closest permitted drop-off point.",
      "Only Muslims are permitted to enter the city limits of Makkah.",
      "Pre-book your return taxi to Jeddah Airport in advance during Umrah and Hajj seasons to avoid delays — allow extra time before your flight.",
      "For Ziyarat, a half-day car covers Jabal Al-Nour, Mina, Arafat, and Jabal Thawr with waiting time included."
    ],
    faqs: [
      { question: "How much is a taxi from Makkah to Jeddah airport?", answer: "A private transfer from Makkah to King Abdulaziz International Airport (JED) is about 80 km and roughly 1 hour — fare confirmed on WhatsApp before booking, no surge. Pre-book and allow buffer time before your flight." },
      { question: "How far is Makkah from Madinah by taxi?", answer: "Makkah to Madinah is about 430 km — roughly a 4 to 5 hour drive via the Haramain highway. Fare confirmed on WhatsApp before booking, with prayer and rest stops included." },
      { question: "Can the taxi drop me at my Makkah hotel near the Haram?", answer: "Yes. We drop you as close to your hotel and Masjid al-Haram as vehicles are permitted. During prayer times some roads close, so the driver uses the nearest allowed checkpoint." },
      { question: "Do you provide Makkah Ziyarat tours by car?", answer: "Yes. A half-day Ziyarat car visits Jabal Al-Nour (Cave of Hira), Jabal Thawr, Mina, and Arafat with a knowledgeable driver and flexible waiting time." },
      { question: "Is taxi available in Makkah 24/7?", answer: "Yes, transfers in Makkah are available around the clock for hotel transfers, airport returns, intercity trips, and Ziyarat — with your fare confirmed before you book, no surge." }
    ],
    relatedLinks: [
      { href: "/routes/makkah-to-abha", label: "Makkah to Abha private car" },
      { href: "/routes/jeddah-airport-to-makkah", label: "Jeddah Airport to Makkah taxi" },
      { href: "/routes/makkah-to-madinah", label: "Makkah to Madinah private transfer" },
      { href: "/distance/makkah-to-madinah", label: "Makkah to Madinah distance & driving time guide" },
      { href: "/services/umrah-transport", label: "Umrah taxi & transport service" },
      { href: "/services/makkah-ziyarat", label: "Makkah Ziyarat tour by car" }
    ]
  },
  madinah: {
    name: "Madinah",
    nameAr: "المدينة المنورة",
    image: "/locations/madinah-hero.webp",
    tagline: "City of the Prophet ﷺ",
    description: "Book a private transfer in Madinah for airport transfers from Prince Mohammad Bin Abdulaziz Airport (MED) (~20 km, ~25 min), Masjid an-Nabawi hotel drop-offs, Ziyarat tours, and onward journeys to Makkah (~430 km, ~4 hours). Drivers in our partner network serve pilgrims arriving at MED and travellers heading to or from Makkah and Jeddah, with prayer and rest stops on request.",
    tldr: "Taxi Saudi Arabia arranges 24/7 private transfer service in Madinah — Prince Mohammad Bin Abdulaziz Airport (MED) transfers (~20 km, ~25 min), Masjid an-Nabawi hotel drop-offs, Ziyarat tours, and Madinah to Makkah journeys (~430 km, ~4 hours).",
    tldrFacts: [
      { label: "Airport (MED)", value: "~20 km · ~25 min" },
      { label: "To Makkah", value: "~430 km · ~4 hr" },
      { label: "To Jeddah Airport", value: "~410 km" },
      { label: "Pricing", value: "Quoted on WhatsApp" }
    ],
    attractions: [
      { name: "Al-Masjid an-Nabawi", dist: "0 km" },
      { name: "Quba Mosque", dist: "4 km" },
      { name: "Mount Uhud", dist: "6 km" },
      { name: "Qiblatain Mosque", dist: "7 km" },
      { name: "Prince Mohammad Airport (MED)", dist: "~20 km" },
      { name: "Makkah (Masjid al-Haram)", dist: "~430 km" }
    ],
    tips: [
      "Prince Mohammad Bin Abdulaziz Airport (MED) is about 20–25 minutes from the Central Area (Markazia) hotels — pre-book your arrival transfer — meet & greet at arrivals.",
      "Ziyarat tours of the holy sites usually take 3–4 hours — book a half-day or full-day car for the best value.",
      "Traffic around Masjid an-Nabawi is heavy after Friday prayers — allow extra time.",
      "For Madinah to Makkah, a private transfer is door-to-door with prayer stops on request; spacious SUVs suit families and luggage."
    ],
    faqs: [
      { question: "How much is a taxi from Madinah airport to the city?", answer: "A private transfer from Prince Mohammad Bin Abdulaziz Airport (MED) to central Madinah hotels is about 20 km and a 25-minute drive — fare confirmed on WhatsApp before booking, with meet & greet at arrivals." },
      { question: "How far is Madinah from Makkah by taxi?", answer: "Madinah to Makkah is about 430 km — roughly a 4 hour drive via the Makkah–Madinah highway. Fare confirmed on WhatsApp before booking, with prayer and rest stops on request." },
      { question: "Can the taxi drop me at my hotel near Masjid an-Nabawi?", answer: "Yes. We drop you as close to your Central Area (Markazia) hotel and Masjid an-Nabawi as vehicles are permitted, handling any prayer-time road restrictions." },
      { question: "Do you offer Madinah Ziyarat tours by car?", answer: "Yes. A half-day Ziyarat car visits Quba Mosque, Mount Uhud, Qiblatain Mosque, and other sites with the car waiting at each stop (transport only — no guide)." },
      { question: "Is taxi available in Madinah 24/7?", answer: "Yes, trips run around the clock in Madinah for airport transfers, hotel pickups, Ziyarat, and intercity trips — with your fare confirmed before you book, no surge." }
    ],
    relatedLinks: [
      { href: "/routes/tabuk-to-madinah", label: "Tabuk to Madinah private car" },
      { href: "/routes/madinah-to-makkah", label: "Madinah to Makkah private transfer" },
      { href: "/distance/makkah-to-madinah", label: "Madinah to Makkah distance & driving time guide" },
      { href: "/services/umrah-transport", label: "Umrah taxi & transport service" },
      { href: "/services/madinah-ziyarat", label: "Madinah Ziyarat tour by car" },
      { href: "/routes/madinah-to-alula", label: "Madinah to AlUla taxi" },
      { href: "/routes/madinah-to-tabuk", label: "Madinah to Tabuk taxi" },
      { href: "/routes/medinah-to-amman", label: "Madinah to Amman, Jordan transfer" }
    ]
  },
  riyadh: {
    name: "Riyadh",
    nameAr: "الرياض",
    image: "/locations/riyadh-hero.webp",
    tagline: "The Saudi Capital",
    description: "Book a private transfer, private car or executive chauffeur in Riyadh for airport transfers from King Khalid International Airport (RUH) (~35 km, ~45 min), corporate and business travel across KAFD, Olaya, and the Diplomatic Quarter, shopping trips, and intercity rides to Dammam (~400 km), Makkah, Jeddah, or Al Ahsa. Our professional drivers cover every Riyadh district 24/7, with hourly chauffeur charters for executives and meet & greet for arrivals. Whether you need a quick city ride, a full business day on hire, or a long-distance transfer, your fare is confirmed on WhatsApp before booking, with no surge pricing.",
    tldr: "Taxi Saudi Arabia arranges 24/7 private transfer, executive car and chauffeur service in Riyadh — King Khalid International Airport (RUH) transfers (~35 km, ~45 min), corporate and business travel across KAFD and Olaya, and intercity rides to Dammam (~400 km), Makkah, and Jeddah. Hourly charters and meet & greet available, quoted on WhatsApp.",
    tldrFacts: [
      { label: "Airport (RUH)", value: "~35 km · ~45 min" },
      { label: "To Dammam", value: "~400 km · ~4 hr" },
      { label: "Rush hours", value: "7–9am, 4–8pm" },
      { label: "Pricing", value: "Quoted on WhatsApp" }
    ],
    attractions: [
      { name: "Kingdom Centre Tower", dist: "City Center" },
      { name: "King Abdullah Financial District (KAFD)", dist: "15 km" },
      { name: "Diriyah (At-Turaif District, UNESCO)", dist: "20 km" },
      { name: "Diplomatic Quarter (DQ)", dist: "12 km" },
      { name: "King Khalid Airport (RUH)", dist: "~35 km" },
      { name: "Boulevard City / Riyadh Season", dist: "18 km" }
    ],
    tips: [
      "Riyadh has heavy traffic between 7–9 AM and 4–8 PM. Book your taxi 30–45 minutes earlier than usual during these hours.",
      "Distances between Riyadh districts are large — always confirm the exact address and district with your driver.",
      "For a full day of meetings, an hourly chauffeur charter is more efficient than separate rides and avoids surge pricing.",
      "King Khalid International Airport (RUH) is about 35 km north of the centre — allow 45–60 minutes during peak hours."
    ],
    faqs: [
      { question: "How much is a taxi from Riyadh airport to the city?", answer: "A private transfer from King Khalid International Airport (RUH) to central Riyadh districts like Olaya or KAFD is about 35 km and a 45-minute drive, with meet & greet at arrivals. Message us on WhatsApp with your flight time for the current fare before you book." },
      { question: "Can I hire a car with driver in Riyadh for a full day?", answer: "Yes. We arrange hourly and full-day chauffeur charters across Riyadh — ideal for business meetings, where the driver waits between stops and knows the fastest routes, avoiding ride-hailing surge pricing." },
      { question: "How far is Riyadh from Dammam by taxi?", answer: "Riyadh to Dammam is about 400 km — roughly a 4-hour drive on Highway 40. We arrange intercity transfers in sedans, SUVs, and vans with rest stops included, quoted on WhatsApp before booking." },
      { question: "Do you cover all Riyadh business districts?", answer: "Yes — KAFD, Olaya, the Diplomatic Quarter, Granada, and Diriyah are all covered 24/7. Share your exact district when booking so the driver plans the best route." },
      { question: "Is taxi available in Riyadh 24/7?", answer: "Yes, we operate around the clock in Riyadh for airport transfers, business travel, shopping, and intercity trips — with your fare confirmed before you book." },
      { question: "Do you offer a private car or executive car service in Riyadh, not just a taxi?", answer: "Yes. Alongside a standard taxi, we provide a pre-booked private car and executive car service in Riyadh — an executive sedan, SUV or van with a professional chauffeur for airport transfers, corporate travel and full-day hire across KAFD, Olaya and the Diplomatic Quarter. Corporate invoicing is available on request; your fare is confirmed on WhatsApp." },
      { question: "Is there a VIP or luxury chauffeur service in Riyadh?", answer: "Yes. For weddings, corporate VIP arrivals and events we run a luxury fleet (Mercedes-Maybach, S-Class, Range Rover, Lexus) through our VIP transportation service — a step above the standard executive sedan/SUV booking, with tailored quotes on request." },
      { question: "What car transportation services are available in Riyadh?", answer: "Airport transfers, point-to-point taxi, hourly and full-day private driver hire, hotel transfers, corporate accounts, and VIP/luxury chauffeur service are all available in Riyadh — each with its own dedicated page linked from this one, or just message us on WhatsApp and we'll point you to the right option." },
      { question: "Can I cancel or change my Riyadh booking?", answer: "Yes. Cancel or reschedule free of charge up to 24 hours before your pickup time — just message us on WhatsApp." },
      { question: "How do I pay for a taxi or chauffeur in Riyadh?", answer: "Pay the driver in cash or by bank transfer — your fare is confirmed on WhatsApp before the trip, with an electronic receipt available on request." },
      { question: "Can I book my Riyadh transfer before I arrive in Saudi Arabia?", answer: "Yes. Message us on WhatsApp or email in advance with your flight details and we'll confirm your Riyadh pickup before you land — no need to wait until you arrive." }
    ],
    assurances: [
      { title: "Fixed fare, confirmed before you ride", desc: "Your fare is agreed on WhatsApp before booking — no meter, no surge pricing, regardless of Riyadh traffic." },
      { title: "Free cancellation up to 24 hours before pickup", desc: "Plans change — cancel or reschedule your Riyadh transfer free of charge up to 24 hours before your pickup time." },
      { title: "Pay the way that suits you", desc: "Cash to the driver or bank transfer — whichever works for your trip." },
      { title: "Electronic receipt on request", desc: "Need a receipt for expenses or reimbursement? Just ask and we'll send one electronically." },
      { title: "English- and Arabic-speaking drivers", desc: "Every driver in our Riyadh network communicates in English and Arabic, for local and international travellers alike." },
      { title: "Available 24/7", desc: "Early flight, late meeting, or a midnight airport arrival — Riyadh transfers run around the clock." }
    ],
    relatedLinks: [
      { href: "/routes/riyadh-to-tabuk", label: "Riyadh to Tabuk private car" },
      { href: "/routes/riyadh-to-jazan", label: "Riyadh to Jazan private car" },
      { href: "/routes/riyadh-to-najran", label: "Riyadh to Najran private car" },
      { href: "/routes/riyadh-to-yanbu", label: "Riyadh to Yanbu private car" },
      { href: "/locations/riyadh/private-driver", label: "Hire a private driver by the hour in Riyadh" },
      { href: "/locations/riyadh/hotel-transfer", label: "Riyadh hotel transfer — Olaya, KAFD & Diplomatic Quarter" },
      { href: "/routes/riyadh-to-abha", label: "Riyadh to Abha private car for summer trips" },
      { href: "/airports/king-khalid-riyadh", label: "King Khalid International Airport (RUH) transfers" },
      { href: "/services/car-recovery/riyadh", label: "Riyadh car recovery & tow truck (satha)" },
      { href: "/locations/riyadh/diriyah", label: "Riyadh to Diriyah taxi & heritage transfer" },
      { href: "/distance/riyadh-to-dammam", label: "Riyadh to Dammam distance & driving time guide" },
      { href: "/services/corporate", label: "Corporate & executive chauffeur accounts" },
      { href: "/routes/riyadh-to-dubai", label: "Riyadh to Dubai — private car with driver" },
      { href: "/routes/riyadh-to-abudhabi", label: "Riyadh to Abu Dhabi — private car with driver" },
      { href: "/cross-border/saudi-to-uae", label: "Saudi Arabia to the UAE by car — all routes" },
      { href: "/routes/abudhabi-to-riyadh", label: "Abu Dhabi to Riyadh by private car" },
      { href: "/routes/riyadh-to-kuwait", label: "Riyadh to Kuwait — private car with driver" },
      { href: "/blog/private-driver-cost-saudi-arabia", label: "How much a private driver costs in Saudi Arabia" },
      { href: "/fleet", label: "Executive sedans, SUVs & vans available in Riyadh" },
      { href: "/pricing", label: "How Riyadh fares are confirmed — no meter, no surge" }
    ]
  },
  jeddah: {
    name: "Jeddah",
    nameAr: "جدة",
    image: "/locations/jeddah-hero.webp",
    tagline: "The Red Sea Gateway to Makkah & Madinah",
    description: "Book a private chauffeur service in Jeddah for airport pickups from King Abdulaziz International Airport (JED), transfers to Makkah (~80 km, ~1 hour) and Madinah (~420 km, ~4–5 hours), and local rides around the Corniche, Al-Balad, and the city centre. Most Umrah and Hajj pilgrims arrive at Jeddah, making it the Kingdom's main gateway — our drivers handle 24/7 night arrivals, meet & greet, and Miqat stops for Ihram. Share your flight number when you book and we check it before pickup.",
    tldr: "Taxi Saudi Arabia provides 24/7 private chauffeur and taxi service in Jeddah, including King Abdulaziz International Airport (JED) pickups and transfers to Makkah (~80 km, ~1 hour) and Madinah (~420 km, ~4–5 hours). Meet & greet included, your flight checked before pickup, and English- and Arabic-speaking drivers.",
    tldrFacts: [
      { label: "To Makkah", value: "~80 km · ~1 hr" },
      { label: "To Madinah", value: "~420 km · ~4–5 hr" },
      { label: "Airport", value: "JED (24/7)" },
      { label: "Pricing", value: "Quoted on WhatsApp" }
    ],
    attractions: [
      { name: "King Abdulaziz Airport (JED)", dist: "Gateway" },
      { name: "Jeddah Corniche & Waterfront", dist: "Coastal" },
      { name: "Historic Al-Balad (UNESCO Site)", dist: "City Center" },
      { name: "King Fahd's Fountain", dist: "Coastal" },
      { name: "Makkah (Masjid al-Haram)", dist: "~80 km" },
      { name: "Madinah (Masjid an-Nabawi)", dist: "~420 km" }
    ],
    tips: [
      "Jeddah Airport (JED) has Terminal 1 (the main hub, including Saudia), the new Terminal 4, the North Terminal and the Hajj and Umrah Terminal. Foreign airlines have been moving from the North Terminal to Terminal 4 since September 2026, so tell us the terminal your airline shows when booking.",
      "For Umrah, ask the driver to stop at the Miqat on the Jeddah–Makkah road so you can enter Ihram before reaching Makkah.",
      "Late-night flights are common at JED — pre-book so a driver is waiting at arrivals, even at 2–4 AM.",
      "Traffic near the Corniche is heavy on Thursday and Friday evenings. Plan ahead."
    ],
    faqs: [
      { question: "How much is a taxi in Jeddah?", answer: "Jeddah city rides and airport pickups are quoted with no surge. Jeddah Airport (JED) to Makkah and Jeddah to Madinah are both available as private transfers — you see the exact fare confirmed on WhatsApp before you book, tolls and taxes included.", category: "Booking" },
      { question: "Is there a taxi at Jeddah airport 24/7?", answer: "Yes. We operate at King Abdulaziz International Airport (JED) around the clock, including late-night and early-morning flights. Share your flight number when you book and we check it before pickup, so your driver is waiting even if the flight is delayed.", category: "Airport" },
      { question: "How far is Jeddah from Makkah by taxi?", answer: "Jeddah is about 80 km from Makkah — roughly a 1-hour drive on the Makkah Expressway. From Jeddah Airport (JED) it is a direct transfer, and the driver can stop at the Miqat for Ihram on request.", category: "Routes" },
      { question: "Can I book a Jeddah taxi in advance?", answer: "Yes, and for airport and Umrah transfers we recommend it. Pre-booking guarantees a vehicle and a clear price confirmed on WhatsApp, with meet & greet at arrivals — especially important during Umrah, Hajj, and Ramadan seasons.", category: "Booking" },
      { question: "Do the drivers speak English or Arabic?", answer: "Yes — our Jeddah drivers speak English and Arabic, which covers the vast majority of international arrivals and local requests. Let us know your language preference when booking.", category: "Booking" },
      { question: "Is there a private car or executive chauffeur service in Jeddah, not just a taxi?", answer: "Yes. Alongside a standard taxi, we provide a pre-booked private car and executive chauffeur service in Jeddah — an executive sedan, SUV or van for airport transfers, Umrah groups, and business travel. Corporate invoicing can be arranged through our sister company, and your fare is confirmed on WhatsApp before booking.", category: "Vehicles" },
      { question: "Can I get a taxi from Jeddah to Taif or Yanbu?", answer: "Yes. Jeddah to Taif is about 170 km — roughly a 2-hour drive via the Al Hada road — and Jeddah to Yanbu is about 330 km, roughly 3 hours. Both are available as private transfers with the fare confirmed on WhatsApp before you book.", category: "Routes" },
      { question: "What's the difference between a Jeddah airport pickup and a Jeddah city taxi?", answer: "An airport pickup means your driver waits in the arrivals hall at King Abdulaziz International Airport (JED) and helps with luggage. A city taxi is a point-to-point ride within Jeddah. Both are quoted and confirmed on WhatsApp before you book.", category: "Airport" }
    ],
    assurances: [
      { title: "Fixed fare, confirmed on WhatsApp", desc: "Your Jeddah fare is agreed before you book — no meter, no surge pricing, tolls included." },
      { title: "24/7 JED airport coverage", desc: "Pickups day and night at King Abdulaziz International Airport, including late and early flights." },
      { title: "English & Arabic-speaking drivers", desc: "Clear communication for international arrivals, Umrah groups, and local business travel." },
      { title: "Miqat stop for Ihram on request", desc: "Tell your driver in advance and they'll stop on the Jeddah–Makkah road before continuing to the Haram." }
    ],
    relatedLinks: [
      { href: "/routes/jeddah-to-tabuk", label: "Jeddah to Tabuk private car" },
      { href: "/routes/taif-to-jeddah", label: "Taif to Jeddah private car" },
      { href: "/routes/jeddah-to-madinah", label: "Jeddah to Madinah taxi" },
      { href: "/routes/jeddah-to-kaec", label: "Jeddah to KAEC (King Abdullah Economic City) taxi" },
      { href: "/routes/jeddah-airport-to-makkah", label: "Jeddah Airport to Makkah taxi" },
      { href: "/routes/jeddah-to-abudhabi", label: "Jeddah to Abu Dhabi — private car with driver" },
      { href: "/services/business-executive", label: "Private chauffeur & executive transport in Jeddah" },
      { href: "/services/corporate", label: "Corporate & executive chauffeur accounts" },
      { href: "/services/car-recovery/jeddah", label: "Jeddah car recovery & tow truck (satha)" },
      { href: "/guides/jeddah-airport-guide", label: "Jeddah Airport (JED) arrivals — full terminal walk-through" },
      { href: "/guides/miqat-jeddah-makkah", label: "Miqat & Ihram when arriving via Jeddah" },
      { href: "/guides/jeddah-airport-to-makkah-guide", label: "Jeddah Airport to Makkah — taxi, train & bus compared" },
      { href: "/guides/jeddah-airport-sim-card", label: "Buying a SIM card at Jeddah Airport" },
      { href: "/blog/private-driver-cost-saudi-arabia", label: "How much a private driver costs in Saudi Arabia" }
    ]
  },
  dammam: {
    name: "Dammam",
    nameAr: "الدمام",
    image: "/locations/dammam-hero.webp",
    tagline: "Eastern Province Capital",
    description: "Book a private transfer in Dammam for airport transfers from King Fahd International Airport (DMM) (~35 km, ~40 min), rides across the Dammam–Khobar–Dhahran metro area, corporate trips to Aramco and the industrial zones, hotel transfers, and cross-border journeys to Bahrain via the King Fahd Causeway (~1 hour). Drivers in our partner network provide 24/7 service for business travellers, families, and tourists heading to Half Moon Bay or Ithra. Every fare is confirmed on WhatsApp before you book, with tolls included and no surge pricing.",
    tldr: "Taxi Saudi Arabia arranges 24/7 private transfer service in Dammam — King Fahd International Airport (DMM) transfers (~35 km, ~40 min), rides across the Dammam–Khobar–Dhahran metro, hotel transfers, and cross-border trips to Bahrain via the King Fahd Causeway (~1 hour). Corporate and family vehicles available, quoted on WhatsApp.",
    tldrFacts: [
      { label: "Airport (DMM)", value: "~35 km · ~40 min" },
      { label: "To Bahrain", value: "~1 hr (Causeway)" },
      { label: "To Riyadh", value: "~400 km · ~4 hr" },
      { label: "Pricing", value: "Quoted on WhatsApp" }
    ],
    attractions: [
      { name: "Half Moon Bay Beach", dist: "30 km" },
      { name: "King Abdulaziz Center for World Culture (Ithra)", dist: "20 km" },
      { name: "Dammam Corniche", dist: "City Center" },
      { name: "King Fahd Airport (DMM)", dist: "~35 km" },
      { name: "King Fahd Causeway (to Bahrain)", dist: "~50 km" },
      { name: "Dhahran / Aramco", dist: "15 km" }
    ],
    tips: [
      "Cross-border transfers to Bahrain run via the King Fahd Causeway — book in advance; each passenger carries their own passport and entry documents.",
      "King Fahd International Airport (DMM) is about 40 minutes from Dammam city centre.",
      "Dammam, Khobar, and Dhahran form one metro area — confirm the exact district when booking.",
      "For Aramco and industrial-zone visits, pre-book a corporate sedan or SUV with a professional driver."
    ],
    faqs: [
      { question: "How much is a taxi from Dammam airport to the city?", answer: "A private transfer from King Fahd International Airport (DMM) to Dammam or Al Khobar is about 35 km and a 40-minute drive — message us on WhatsApp with your flight time for a clear fare, meet & greet at arrivals." },
      { question: "Can I take a taxi from Dammam to Bahrain?", answer: "Yes. We arrange cross-border transfers to Bahrain via the King Fahd Causeway, roughly a 1-hour drive. Each passenger carries their own valid passport and entry documents and completes the border checks in person." },
      { question: "How far is Dammam from Riyadh by taxi?", answer: "Dammam to Riyadh is about 400 km — roughly a 4-hour drive on Highway 40. We arrange intercity transfers in sedans, SUVs, and vans with rest stops included, quoted on WhatsApp before booking." },
      { question: "Do you serve the whole Dammam–Khobar–Dhahran area?", answer: "Yes — the three cities form one metropolitan area and we cover all of it 24/7, including Aramco, the corniche, business hotels, malls, and the industrial zones. Confirm your exact district when booking." },
      { question: "Is taxi available in Dammam 24/7?", answer: "Yes, we operate around the clock in the Eastern Province for airport transfers, corporate travel, hotel transfers, cross-border trips, and intercity journeys — with your fare confirmed before you book." },
      { question: "Can you arrange a hotel transfer within Dammam?", answer: "Yes. We arrange transfers between Dammam hotels, business districts, the airport, and the corniche — useful for conference attendees and business travellers moving between meetings." }
    ],
    relatedLinks: [
      { href: "/locations/dhahran", label: "Dhahran — Saudi Aramco & KFUPM taxi" },
      { href: "/locations/jubail", label: "Jubail — Industrial City taxi & corporate accounts" },
      { href: "/cross-border/saudi-to-bahrain", label: "Dammam to Bahrain and other causeway transfers" },
      { href: "/cross-border/saudi-to-qatar", label: "Eastern Province to Doha, Qatar by car" },
      { href: "/routes/dammam-to-alahsa", label: "Dammam to Al Ahsa (Hofuf) private car" },
      { href: "/locations/alkhobar", label: "Al Khobar taxi & Bahrain causeway transfers" },
      { href: "/distance/riyadh-to-dammam", label: "Riyadh to Dammam distance & driving time guide" },
      { href: "/routes/dammam-to-manama", label: "Dammam to Manama, Bahrain taxi" },
      { href: "/routes/dammam-to-doha", label: "Dammam to Doha, Qatar taxi" },
      { href: "/routes/dammam-to-abudhabi", label: "Dammam to Abu Dhabi — private car with driver" },
      { href: "/routes/dammam-to-dubai", label: "Dammam to Dubai — private car with driver" },
      { href: "/routes/dammam-to-jeddah", label: "Dammam to Jeddah by private car, via Riyadh" },
      { href: "/routes/jeddah-to-dammam", label: "Arriving from Jeddah: Jeddah to Dammam transfer" },
      { href: "/services/car-recovery/dammam", label: "Dammam car recovery & tow truck (satha)" }
    ]
  },
  dhahran: {
    name: "Dhahran",
    nameAr: "الظهران",
    image: "/locations/dammam-hero.webp",
    tagline: "Home of Saudi Aramco & KFUPM",
    description: "Book a private transfer in Dhahran for transfers to and from King Fahd International Airport (DMM) (~50 km, ~40 min), corporate travel to Saudi Aramco headquarters, Dhahran Techno Valley, and King Fahd University of Petroleum & Minerals (KFUPM), plus connections to Dammam, Al Khobar, and Jubail. Visitors share the host company and gate name when booking so the driver plans the right entry point, and companies can request a written quote by email. Corporate invoicing can be arranged through our sister company. Fares are fixed in advance with no surge pricing.",
    tldr: "Taxi Saudi Arabia arranges 24/7 private transfer service in Dhahran — King Fahd International Airport (DMM) transfers (~50 km, ~40 min), corporate transport to Saudi Aramco HQ and KFUPM, and connections to Dammam, Al Khobar, and Jubail. Written quotes for companies; corporate invoicing can be arranged through our sister company.",
    tldrFacts: [
      { label: "Airport (DMM)", value: "~25 km · ~25 min" },
      { label: "To Al Khobar", value: "~15 km · ~15 min" },
      { label: "To Jubail", value: "~85 km · ~60 min" },
      { label: "Pricing", value: "Quoted on WhatsApp" }
    ],
    attractions: [
      { name: "Saudi Aramco Headquarters", dist: "City Area" },
      { name: "KFUPM (King Fahd University)", dist: "3 km" },
      { name: "Dhahran Techno Valley", dist: "4 km" },
      { name: "Ithra (King Abdulaziz Center)", dist: "6 km" },
      { name: "King Fahd Airport (DMM)", dist: "~25 km" },
      { name: "Al Khobar / Dammam", dist: "~15–25 km" }
    ],
    tips: [
      "Aramco and KFUPM sites require visitor badges or gate clearance — share your host company and gate name when booking so the driver can plan the correct entry point and waiting area.",
      "King Fahd International Airport (DMM) is about 40 minutes from Dhahran.",
      "Companies can request a written quote by email. Corporate invoicing can be arranged through our sister company.",
      "Dhahran, Al Khobar, Dammam, and Jubail are all served by the same Eastern Province driver network for same-day bookings."
    ],
    faqs: [
      { question: "How much is a taxi from Dhahran to Dammam airport?", answer: "A taxi from Dhahran to King Fahd International Airport (DMM) is about 50 km — roughly a 40-minute drive. Sedans, SUVs and vans are available, fare confirmed on WhatsApp before booking." },
      { question: "Do you offer corporate accounts for Saudi Aramco contractors?", answer: "Companies, contractors and consultants visiting Aramco, KFUPM or Dhahran Techno Valley can request a written quote by email for the trips and dates they need. Corporate invoicing can be arranged through our sister company." },
      { question: "Can you pick up visitors from inside Aramco or KFUPM gates?", answer: "Share your host company, badge type, and gate name when booking so the driver can plan the correct visitor entry point and waiting area — some Aramco facilities have restricted access requiring advance notice." },
      { question: "How far is Dhahran from Al Khobar and Jubail?", answer: "Dhahran is about 15 km from Al Khobar (roughly 15 minutes) and 85 km from Jubail (roughly an hour). We serve all three cities with the same Eastern Province driver network." },
      { question: "Is taxi available in Dhahran 24/7?", answer: "Yes, we run 24/7 in Dhahran, including early-morning and late-night pickups for shift workers, contractors, and airport connections." }
    ]
  },
  jubail: {
    name: "Jubail",
    nameAr: "الجبيل",
    image: "/locations/dammam-hero.webp",
    tagline: "Saudi Arabia's Industrial Powerhouse",
    description: "Book a private transfer in Jubail for transfers to and from King Fahd International Airport (DMM) (~90 km, ~65 min), corporate travel across Jubail Industrial City I & II, contractor and camp transport for SABIC, Aramco, and Royal Commission (RCJY) sites, and connections to Dammam, Al Khobar, and Dhahran. Share the company and site name when booking so the driver plans the right gate, and companies can request a written quote by email. Corporate invoicing can be arranged through our sister company. Fares are fixed in advance with no surge pricing.",
    tldr: "Taxi Saudi Arabia arranges 24/7 private transfer service in Jubail — King Fahd International Airport (DMM) transfers (~90 km, ~65 min), corporate and contractor transport across Jubail Industrial City, and connections to Dammam, Al Khobar, and Dhahran. Monthly corporate billing available for contractor accounts.",
    tldrFacts: [
      { label: "Airport (DMM)", value: "~90 km · ~65 min" },
      { label: "To Dammam", value: "~90 km · ~65 min" },
      { label: "To Al Khobar", value: "~75 km · ~55 min" },
      { label: "Pricing", value: "Quoted on WhatsApp" }
    ],
    attractions: [
      { name: "Jubail Industrial City I & II", dist: "City Area" },
      { name: "SABIC Headquarters", dist: "5 km" },
      { name: "Jubail Corniche", dist: "City Center" },
      { name: "Al-Fanateer Beach", dist: "8 km" },
      { name: "King Fahd Airport (DMM)", dist: "~90 km" },
      { name: "Dammam / Al Khobar", dist: "~90 km" }
    ],
    tips: [
      "Jubail Industrial City has restricted gate access at several plants — share your company/site name when booking so the driver can plan the correct entry point.",
      "King Fahd International Airport (DMM) is about 65 minutes from Jubail — allow extra buffer time around shift-change hours.",
      "Companies can request a written quote by email. Corporate invoicing can be arranged through our sister company.",
      "Jubail, Dammam, Al Khobar, and Dhahran are all served by the same Eastern Province driver network for same-day bookings."
    ],
    faqs: [
      { question: "How much is a taxi from Jubail to Dammam airport?", answer: "A taxi from Jubail to King Fahd International Airport (DMM) is about 90 km — roughly a 65-minute drive. Sedans, SUVs and vans are available for groups, fare confirmed on WhatsApp before booking." },
      { question: "Do you offer corporate accounts for Jubail Industrial City companies?", answer: "Companies and contractors in Jubail Industrial City I & II can request a written quote by email for the trips and dates they need. Corporate invoicing can be arranged through our sister company." },
      { question: "Is taxi available in Jubail 24/7, including night shifts?", answer: "Yes, we run 24/7 in Jubail, including early-morning and night shift-change hours for plant workers and contractors." },
      { question: "How far is Jubail from Al Khobar and Dammam?", answer: "Jubail is about 75 km from Al Khobar and 90 km from Dammam — both roughly an hour's drive. We serve all three cities with the same Eastern Province driver network." },
      { question: "Can you pick up from inside Jubail Industrial City plants?", answer: "Yes. Share your company name and gate/site location when booking so the driver can plan the correct access route — some plants have restricted entry points." }
    ],
    relatedLinks: [
      { href: "/locations/dhahran", label: "Dhahran — Saudi Aramco & KFUPM taxi" },
      { href: "/locations/dammam", label: "Dammam taxi & King Fahd Airport transfers" },
      { href: "/cross-border/saudi-to-kuwait", label: "Jubail and Eastern Province to Kuwait by car" },
      { href: "/routes/jubail-to-kuwait", label: "Jubail to Kuwait City private transfer" },
      { href: "/routes/dammam-airport-to-jubail", label: "Dammam Airport to Jubail transfer" },
      { href: "/services/car-recovery/jubail", label: "Jubail car recovery & tow truck (satha)" }
    ]
  },
  alula: {
    name: "AlUla",
    nameAr: "العلا",
    image: "/locations/alula-hero.webp",
    tagline: "Saudi Arabia's Archaeological Wonder",
    description: "Book a taxi or full-day car hire in AlUla to visit Hegra (Mada'in Salih), Elephant Rock, Maraya, Dadan, and the Old Town. Our drivers provide comfortable transport between AlUla International Airport (ULH), luxury resorts, and all the heritage sites, which are spread across the valley. AlUla is best visited between October and March, and a private SUV with a driver is the easiest way to link the widely spaced attractions at your own pace, with waiting time included. We also offer road transfers to and from Madinah (~330 km, ~3.5 hours) for pilgrims combining Ziyarat with a heritage trip.",
    tldr: "Taxi Saudi Arabia provides taxi and full-day car hire in AlUla — airport (ULH) transfers, resort pickups, and guided sightseeing across Hegra, Dadan, Elephant Rock, and Maraya. An SUV with driver is the most comfortable way to link the spread-out sites; road transfers to Madinah (~330 km) also available.",
    tldrFacts: [
      { label: "UNESCO site", value: "Hegra (22 km)" },
      { label: "Airport", value: "ULH" },
      { label: "Best season", value: "Oct–Mar" },
      { label: "To Madinah", value: "~330 km · ~3.5 hr" }
    ],
    attractions: [
      { name: "Hegra — Mada'in Salih (UNESCO)", dist: "22 km" },
      { name: "Elephant Rock (Jabal Al-Fil)", dist: "10 km" },
      { name: "Maraya Concert Hall", dist: "15 km" },
      { name: "AlUla Old Town", dist: "5 km" },
      { name: "Dadan & Jabal Ikmah", dist: "18 km" },
      { name: "AlUla Airport (ULH)", dist: "35 km" }
    ],
    tips: [
      "Book your AlUla taxi in advance — the area is popular and vehicles fill up fast during festivals and the cooler season.",
      "Many resorts and sites are spread across desert terrain. An SUV is the most comfortable option.",
      "Visit between October and March; summer temperatures regularly exceed 40°C.",
      "A full-day car with waiting time is the easiest way to combine Hegra, Dadan, and Elephant Rock in one trip."
    ],
    faqs: [
      { question: "How do I get around AlUla's attractions?", answer: "The sites are spread across the valley, so a private car or SUV with a driver is the most comfortable option. A full-day hire links Hegra, Dadan, Elephant Rock, and the Old Town with waiting time at each stop." },
      { question: "How far is Hegra from AlUla town?", answer: "Hegra (Mada'in Salih), Saudi Arabia's first UNESCO World Heritage Site, is about 22 km from the centre of AlUla — an easy drive with your booked car." },
      { question: "Can I get a taxi from AlUla airport to my resort?", answer: "Yes. We provide transfers from AlUla International Airport (ULH) to the resorts and hotels, and onward sightseeing trips. Pre-booking is recommended during festival season." },
      { question: "What is the best time to visit AlUla?", answer: "October to March, when daytime temperatures are a comfortable 15–25°C. Summers are very hot, so the cooler months are best for outdoor heritage sites." },
      { question: "Can I travel between AlUla and Madinah by car?", answer: "Yes. We offer road transfers between AlUla and Madinah, about 330 km and roughly a 3.5-hour drive — popular with pilgrims adding a heritage trip to their Ziyarat." }
    ],
    relatedLinks: [
      { href: "/routes/alula-airport-to-banyan-tree", label: "AlUla Airport to Banyan Tree AlUla — private VIP transfer" },
      { href: "/routes/alula-airport-to-resorts", label: "AlUla Airport to Resorts" },
      { href: "/cross-border/saudi-to-jordan", label: "AlUla to Petra, Aqaba & Amman — Jordan transfers" },
      { href: "/routes/madinah-to-alula", label: "Madinah to AlUla taxi" },
      { href: "/routes/alula-to-aqaba", label: "AlUla to Aqaba, Jordan transfer" },
      { href: "/routes/alula-to-amman", label: "AlUla to Amman, Jordan transfer" },
      { href: "/fleet/mercedes-s-class", label: "Mercedes S-Class — VIP Executive Sedan" }
    ]
  },
  taif: {
    name: "Taif",
    nameAr: "الطائف",
    image: "/locations/taif-hero.webp",
    tagline: "The City of Roses",
    description: "Book a private chauffeur service in Taif for day trips from Makkah (~90 km, ~1 hour 10) and Jeddah (~170 km), mountain tours along the scenic Al Hada road, and visits to the famous rose farms. Taif's cool climate makes it a favourite summer escape. We provide airport transfers from Taif Regional Airport (TIF), pilgrim transfers, and full-day car hire for families touring Al Hada, Al Shafa, and the cable car — all with your fare confirmed before you book, no surge.",
    tldr: "Taxi Saudi Arabia arranges private chauffeur and transfer service in Taif — day trips from Makkah (~90 km, ~1 hr 10) and Jeddah (~170 km), Taif Regional Airport (TIF) transfers, and mountain tours along the Al Hada and Al Shafa roads.",
    tldrFacts: [
      { label: "To Makkah", value: "~90 km · ~1 hr 10" },
      { label: "To Jeddah", value: "~170 km · ~2 hr" },
      { label: "Airport", value: "TIF" },
      { label: "Pricing", value: "Quoted on WhatsApp" }
    ],
    attractions: [
      { name: "Al Hada Mountain & Cable Car", dist: "On the Makkah road" },
      { name: "Shubra Palace", dist: "City Center" },
      { name: "Al Rudaf Park", dist: "In Taif" },
      { name: "Al Shafa Highlands", dist: "South of the city" },
      { name: "Taif Rose Farms", dist: "Al Hada and Al Shafa" },
      { name: "Taif Regional Airport (TIF)", dist: "Airport" }
    ],
    tips: [
      "Taif is a popular summer escape — book early during the Taif Season festival.",
      "The Makkah–Taif mountain road (Al Hada) is steep and winding; an experienced driver is recommended.",
      "Spring (March–April) is the rose-harvest season — ideal for visiting the rose farms and distilleries.",
      "Combine a Makkah Ziyarat trip with a cool day out in Taif using a full-day car hire."
    ],
    faqs: [
      { question: "How much is a taxi from Makkah to Taif?", answer: "A taxi from Makkah to Taif is about 90 km — roughly a 1 hour 10 minute drive on the Al Hada mountain road. Fare confirmed on WhatsApp before booking, with an experienced driver for the winding route." },
      { question: "How far is Taif from Jeddah by taxi?", answer: "Taif is about 170 km from Jeddah — roughly a 2-hour drive. We offer transfers and full-day car hire for sightseeing in the Taif highlands." },
      { question: "Can I do a day trip to Taif from Makkah?", answer: "Yes. A full-day car with a driver lets you visit Al Hada, the cable car, Al Shafa, and the rose farms, then return — a cool, scenic break from the Makkah heat." },
      { question: "Does Taif have an airport?", answer: "Yes, Taif Regional Airport (TIF). We provide meet & greet transfers from the airport to the city and the mountain resorts." },
      { question: "Is taxi available in Taif 24/7?", answer: "Yes, we operate around the clock in Taif for airport transfers, day trips, and mountain tours — with your fare confirmed on WhatsApp before you book." }
    ],
    relatedLinks: [
      { href: "/routes/taif-to-jeddah", label: "Taif to Jeddah private car" },
      { href: "/services/makkah-ziyarat", label: "Makkah Ziyarat tours (combine with a Taif day trip)" },
      { href: "/routes/taif-to-makkah", label: "Taif to Makkah private car" },
      { href: "/services/business-executive", label: "Private chauffeur & executive transport" },
      { href: "/locations/makkah", label: "Makkah private transfer & chauffeur service" },
      { href: "/routes/riyadh-to-taif", label: "Riyadh to Taif private car (~785 km)" }
    ]
  },
  alkhobar: {
    name: "Al Khobar",
    nameAr: "الخبر",
    image: "/locations/alkhobar-hero.webp",
    tagline: "Eastern Province Waterfront",
    description: "Book a private transfer in Al Khobar for corporate trips, Corniche outings, airport transfers from King Fahd International Airport (DMM) (~30 km), and cross-border journeys to Bahrain via the King Fahd Causeway (~1 hour). Al Khobar sits within the Dammam–Khobar–Dhahran metro area and is a hub for Aramco and business travellers. Our professional drivers provide reliable 24/7 service across the Eastern Province, with corporate sedans, family SUVs, and Causeway border assistance — all with your fare confirmed before you book, no surge.",
    tldr: "Taxi Saudi Arabia arranges 24/7 private transfer service in Al Khobar — King Fahd International Airport (DMM) transfers (~30 km), corporate and Corniche rides, and cross-border trips to Bahrain via the King Fahd Causeway (~1 hour). Part of the Dammam–Khobar–Dhahran metro coverage.",
    tldrFacts: [
      { label: "Airport (DMM)", value: "~30 km · ~35 min" },
      { label: "To Bahrain", value: "~1 hr (Causeway)" },
      { label: "Causeway", value: "~25 km" },
      { label: "Pricing", value: "Quoted on WhatsApp" }
    ],
    attractions: [
      { name: "Khobar Corniche", dist: "Coastal" },
      { name: "King Fahd Causeway (to Bahrain)", dist: "25 km" },
      { name: "Al Rashid Mall", dist: "City Center" },
      { name: "Half Moon Bay", dist: "20 km" },
      { name: "Dhahran / Aramco", dist: "12 km" },
      { name: "King Fahd Airport (DMM)", dist: "~30 km" }
    ],
    tips: [
      "Cross-border trips to Bahrain via the Causeway — share your travel documents in advance.",
      "Khobar, Dammam, and Dhahran form one metro area; confirm the exact district when booking.",
      "For Aramco and corporate visits, pre-book a sedan or SUV with a professional driver.",
      "The Khobar Corniche is busy on Thursday and Friday evenings — allow extra time."
    ],
    faqs: [
      { question: "Can I take a taxi from Al Khobar to Bahrain?", answer: "Yes. We run cross-border transfers from Al Khobar to Bahrain via the King Fahd Causeway, roughly a 1-hour drive. Each passenger carries their own valid passport and entry documents and completes the border checks in person." },
      { question: "How much is a taxi from Al Khobar to Dammam airport?", answer: "A taxi from Al Khobar to King Fahd International Airport (DMM) is about 30 km and a 35-minute drive — fare confirmed on WhatsApp before booking, with meet & greet at arrivals." },
      { question: "Do you provide corporate taxi service in Al Khobar?", answer: "Yes. We offer corporate sedans and SUVs with professional drivers for Aramco, Dhahran, and business travel across the Eastern Province, with hourly and full-day options." },
      { question: "Is Al Khobar part of the same area as Dammam?", answer: "Yes — Al Khobar, Dammam, and Dhahran form one connected metro area. We cover all of it 24/7; just confirm your exact district when booking." },
      { question: "Is taxi available in Al Khobar 24/7?", answer: "Yes, we operate around the clock in Al Khobar for airport transfers, corporate travel, Corniche outings, and cross-border trips — with your fare confirmed before you book, no surge." }
    ],
    relatedLinks: [
      { href: "/cross-border/saudi-to-bahrain", label: "Al Khobar to Bahrain over the King Fahd Causeway" },
      { href: "/routes/alkhobar-to-manama", label: "Al Khobar to Manama private car" },
      { href: "/routes/alkhobar-to-doha", label: "Al Khobar to Doha via Salwa" },
      { href: "/locations/dammam", label: "Dammam taxi & King Fahd Airport transfers" },
    ],
  },
  yanbu: {
    name: "Yanbu",
    nameAr: "ينبع",
    image: "/locations/yanbu-hero.webp",
    tagline: "Red Sea Diving & Industrial Hub",
    description: "Book a private transfer in Yanbu for airport transfers, Red Sea diving and beach trips, and intercity rides to Madinah (~240 km, ~2 hr 50 min) and Jeddah (~330 km). Yanbu is both a popular pilgrim gateway and a major industrial hub, so our professional drivers serve Yanbu Al-Bahr (the city), Yanbu Industrial City, and the resorts along the coast. Whether you are a pilgrim heading to Madinah, a diver visiting Sharm Yanbu, or a contractor working in the industrial zone, fares are fixed in advance with no surge pricing.",
    tldr: "Taxi Saudi Arabia arranges private transfer service in Yanbu — airport transfers, Red Sea diving and beach trips, and intercity rides to Madinah (~240 km, ~2 hr 50 min) and Jeddah (~330 km). Drivers cover both Yanbu Al-Bahr and the Industrial City.",
    tldrFacts: [
      { label: "To Madinah", value: "~240 km · ~2 hr 50 min" },
      { label: "To Jeddah", value: "~330 km · ~3.5 hr" },
      { label: "Airport", value: "YNB" },
      { label: "Pricing", value: "Quoted on WhatsApp" }
    ],
    attractions: [
      { name: "Yanbu Corniche", dist: "Coastal" },
      { name: "Yanbu Industrial City", dist: "15 km" },
      { name: "Sharm Yanbu Diving Sites", dist: "Coastal" },
      { name: "Yanbu Al-Bahr Old Town", dist: "City Center" },
      { name: "Prince Abdul Mohsin Airport (YNB)", dist: "~12 km" },
      { name: "Madinah (Masjid an-Nabawi)", dist: "~240 km" }
    ],
    tips: [
      "Yanbu to Madinah is a popular pilgrim route (about 240 km, ~2 hr 50 min).",
      "Confirm whether you need Yanbu Al-Bahr (city) or the Industrial City — they are far apart.",
      "For diving trips, book a vehicle with luggage room for equipment.",
      "Pre-book your Madinah transfer in advance during Umrah and Hajj seasons."
    ],
    faqs: [
      { question: "How far is Yanbu from Madinah by taxi?", answer: "Yanbu to Madinah is about 240 km — roughly a 2 hour 50 minute drive. It is a popular pilgrim route, and we offer transfers in sedans, SUVs, and vans with prayer and rest stops." },
      { question: "Can I get a taxi from Yanbu to Jeddah?", answer: "Yes. Yanbu to Jeddah is about 330 km, roughly a 3.5-hour drive along the Red Sea coast. We provide intercity transfers with comfortable vehicles for the journey." },
      { question: "Do you serve both Yanbu city and the Industrial City?", answer: "Yes — we cover Yanbu Al-Bahr (the city), Yanbu Industrial City, and the coastal resorts. The two areas are far apart, so confirm your exact location when booking." },
      { question: "Is there a taxi for Yanbu diving and beach trips?", answer: "Yes. We provide day trips to Sharm Yanbu and the coastal diving and beach spots, with vehicles that have room for diving equipment and luggage." },
      { question: "Is taxi available in Yanbu 24/7?", answer: "Yes, we operate around the clock in Yanbu for airport transfers, pilgrim routes to Madinah, and intercity travel — with your fare confirmed on WhatsApp before you book." }
    ]
  },
  neom: {
    name: "NEOM",
    nameAr: "نيوم",
    image: "/locations/neom-hero.webp",
    tagline: "Saudi Arabia's Giga-Project & Future Region",
    description: "Book a private transfer or executive chauffeur in NEOM and the surrounding Tabuk region. We provide reliable private transport for corporate visits, contractor site travel, and airport transfers connecting Tabuk Regional Airport (TUU), NEOM Bay Airport (NUM), and Red Sea International Airport (RSI) to NEOM Bay / Sharma, Magna and Oxagon; other NEOM sites on request, subject to access arranged by your host. Whether traveling for business or tourism, our professional drivers offer executive sedans and spacious SUVs at fixed, transparent fares with no surge pricing.",
    tldr: "Taxi Saudi Arabia provides private transfer and executive chauffeur services across NEOM and the Tabuk region — serving Tabuk Airport (TUU), NEOM Bay Airport (NUM), and Red Sea International (RSI) transfers to NEOM Bay / Sharma, Magna and Oxagon; other NEOM sites on request, subject to access arranged by your host.",
    tldrFacts: [
      { label: "Main airports", value: "Tabuk (TUU) & RSI" },
      { label: "Key destinations", value: "Sharma, Magna, Oxagon" },
      { label: "Coast", value: "Gulf of Aqaba" },
      { label: "Pricing", value: "Quoted on WhatsApp" }
    ],
    attractions: [
      { name: "The Line", dist: "Project Zone" },
      { name: "Oxagon", dist: "Industrial Zone" },
      { name: "Trojena", dist: "Mountain Zone" },
      { name: "Sindalah Island", dist: "Luxury Island" },
      { name: "NEOM Bay & Sharma", dist: "Coastal Hub" },
      { name: "Tabuk Airport (TUU)", dist: "Regional Hub (~180 km)" }
    ],
    tips: [
      "NEOM covers a vast area — provide your specific destination or gate access point when requesting a transfer.",
      "Tabuk Airport (TUU) is the primary regional air gateway (~180 km), while NEOM Bay (NUM) and Red Sea International (RSI) also serve the region.",
      "Given the long highway distances across the region, executive SUVs (e.g. GMC Yukon XL) provide optimal comfort.",
      "Corporate invoicing can be arranged through our sister company.",
      "Confirm any required site entry clearance with your host before travel."
    ],
    faqs: [
      { question: "How can I book a private transfer or executive car in NEOM?", answer: "You can book directly online via our booking page or request a customized quote on WhatsApp for executive chauffeured vehicles, airport pickups, or multi-day business transportation." },
      { question: "Do you provide airport transfers from Tabuk Airport to NEOM?", answer: "Yes, we operate private airport transfers from Tabuk Regional Airport (TUU) directly to NEOM project sites and coastal hubs (~180 km). A clear quote is provided on WhatsApp prior to booking." },
      { question: "Can I book a private car for business travel in NEOM?", answer: "Yes. We offer executive sedans and spacious SUVs with professional drivers for contractor site visits, corporate delegations, and regional business travel across NEOM and Tabuk." },
      { question: "Which NEOM destinations do your private transfers cover?", answer: "Confirmed pickup and drop-off points are NEOM Bay / Sharma, Magna, Oxagon and Tabuk city. For other NEOM sites, send the location and we confirm whether a transfer is possible — site access is arranged by your host." },
      { question: "Is private transport available in NEOM 24/7?", answer: "Yes, we provide round-the-clock private transfer and executive car services across NEOM and the Tabuk region at pre-confirmed fixed fares." }
    ],
    relatedLinks: [
      { href: "/routes/tabuk-airport-to-neom", label: "Tabuk Airport to NEOM transfer" },
      { href: "/routes/red-sea-airport-to-neom", label: "Red Sea Airport to NEOM transfer" },
      { href: "/routes/haql-to-aqaba", label: "Haql to Aqaba — the shortest way into Jordan" },
      { href: "/cross-border/saudi-to-jordan", label: "NEOM to Aqaba & Amman cross-border transfers" },
      { href: "/routes/riyadh-to-neom", label: "Riyadh to NEOM long-distance taxi" },
      { href: "/routes/jeddah-to-neom", label: "Jeddah to NEOM long-distance taxi" },
      { href: "/routes/neom-to-aqaba", label: "NEOM to Aqaba, Jordan — private car with driver" },
      { href: "/routes/neom-to-amman", label: "NEOM to Amman, Jordan — private car with driver" },
      { href: "/airports/tabuk-regional", label: "Tabuk Regional Airport (TUU)" },
      { href: "/airports/red-sea", label: "Red Sea International Airport (RSI)" },
      { href: "/fleet/gmc-yukon-xl", label: "GMC Yukon XL — Family & Group SUV" },
      { href: "/fleet/mercedes-s-class", label: "Mercedes S-Class — VIP Executive Sedan" }
    ]
  },
  abha: {
    name: "Abha",
    nameAr: "أبها",
    image: "/locations/abha-hero.webp",
    tagline: "The Misty Mountain City of Asir",
    description: "Book a private transfer in Abha for mountain tours, Soudah Peak trips, airport transfers from Abha International Airport (AHB), and rides across the Asir region including Khamis Mushait. Abha sits high in the Sarawat mountains and stays cool and misty year-round, making it Saudi Arabia's most popular summer escape. Our drivers are experienced on the steep, winding high-altitude roads and provide comfortable SUVs for families touring Soudah, the cable cars, and the heritage villages — all with your fare confirmed before you book, no surge.",
    tldr: "Taxi Saudi Arabia arranges private transfer service in Abha — Abha International Airport (AHB) transfers, Soudah Peak and cable-car trips, and rides across the Asir region including Khamis Mushait.",
    tldrFacts: [
      { label: "Airport", value: "AHB" },
      { label: "AHB Airport → Soudah", value: "~45 km" },
      { label: "Also covers", value: "Khamis Mushait" },
      { label: "Pricing", value: "Quoted on WhatsApp" }
    ],
    attractions: [
      { name: "Soudah Peak & Cable Car", dist: "~45 km from AHB airport" },
      { name: "Abha Dam Lake", dist: "City Center" },
      { name: "Green Mountain (Al Jabal Al Akhdar)", dist: "Near Abha" },
      { name: "Habala Heritage Village", dist: "Aseer highlands" },
      { name: "Abha International Airport (AHB)", dist: "Airport" },
      { name: "Khamis Mushait", dist: "Neighbouring city" }
    ],
    tips: [
      "Abha is cool and misty year-round — very popular in summer, so book ahead during the Asir season.",
      "Mountain roads to Soudah are steep; an SUV is the most comfortable choice.",
      "Pre-book your meet & greet transfer from Abha International Airport (AHB) — we track your flight.",
      "Combine Soudah, the cable car, and Habala village in a full-day car hire for the best value."
    ],
    faqs: [
      { question: "How much is a taxi from Abha airport to the city?", answer: "A private car from Abha International Airport (AHB) to your hotel is quoted as one fixed fare — confirmed on WhatsApp before booking, with meet & greet at arrivals." },
      { question: "Can I do a Soudah Peak day trip from Abha?", answer: "Yes. A full-day car with a driver takes you to Soudah Peak, the cable car, and the viewpoints, then back — the easiest way to enjoy the highlands without driving the steep roads yourself." },
      { question: "Is an SUV better for Abha's mountain roads?", answer: "Yes. The roads to Soudah and the Asir highlands are steep and winding, so a comfortable SUV with an experienced local driver is recommended, especially for families." },
      { question: "Does the taxi cover Khamis Mushait too?", answer: "Yes — transfers can be arranged to both Abha and Khamis Mushait, along with the Asir heritage villages and viewpoints, with your fare confirmed on WhatsApp before you book." },
      { question: "Is taxi available in Abha 24/7?", answer: "Yes — transfers can be booked 24/7 for airport arrivals, mountain tours, and rides across the Asir region, with your fare confirmed on WhatsApp before you book." },
      { question: "Can I travel from Abha to Jizan or Najran by private car?", answer: "Yes. Abha to Jizan is about 200 km by road and Najran to Abha about 247 km. Each is a fixed-fare private transfer confirmed on WhatsApp before you book." }
    ],
    relatedLinks: [
      { href: "/routes/abha-to-riyadh", label: "Abha to Riyadh private car" },
      { href: "/routes/makkah-to-abha", label: "Makkah to Abha private car" },
      { href: "/airports/abha-regional", label: "Abha airport (AHB) pickups" },
      { href: "/routes/riyadh-to-abha", label: "Riyadh to Abha private car" },
      { href: "/routes/abha-to-jizan", label: "Abha to Jizan private transfer" },
      { href: "/routes/najran-to-abha", label: "Najran to Abha private transfer" },
      { href: "/routes/abha-to-jeddah", label: "Abha to Jeddah car with driver" },
      { href: "/locations/jizan", label: "Private transfers in Jizan" }
    ]
  },
  // Added 2026-10-27. Jizan coverage confirmed by the owner. Distances are OSRM
  // road distances measured 2026-10-27. No hotel, ferry-time or attraction
  // distance claims — none verified. Hero is the shared generic illustration.
  jizan: {
    name: "Jizan",
    nameAr: "جازان",
    image: "/airports/med-hero.webp",
    tagline: "The Red Sea South, Below the Asir Mountains",
    description: "Book a private driver or transfer in Jizan for airport pickups from Jizan Airport (GIZ), hotel and business trips in the city, and the road up to Abha and the Asir highlands. Jizan sits on the hot Red Sea coastal plain, so a pre-booked car with a driver is the easy way to move between the airport, your hotel and onward destinations. Transfers can be booked 24/7 and the fare is confirmed on WhatsApp before you book.",
    tldr: "Taxi Saudi Arabia arranges private transfers in Jizan — Jizan Airport (GIZ) pickups about 5 km from the centre, hotel and business rides across the city, and long-distance transfers to Abha (~200 km, about 2.5 hours). Fixed fare confirmed on WhatsApp before you book.",
    tldrFacts: [
      { label: "Airport", value: "GIZ (~5 km from centre)" },
      { label: "To Abha", value: "~200 km · ~2.5 hr" },
      { label: "Hours", value: "24/7 booking" },
      { label: "Pricing", value: "Quoted on WhatsApp" }
    ],
    attractions: [
      { name: "Jizan Airport (GIZ)", dist: "~5 km from the centre" },
      { name: "Abha and the Asir highlands", dist: "~200 km by road" },
      { name: "Najran", dist: "Long-distance transfer on request" },
      { name: "Farasan Islands", dist: "Offshore, ferry connection from Jizan" }
    ],
    tips: [
      "Jizan is hot, especially in summer — a pre-booked air-conditioned car beats waiting outside the airport.",
      "GIZ is Jizan's airport. Do not confuse it with JED, which is Jeddah's, a very long drive away.",
      "Heading up to Abha? The road climbs the mountain escarpment — tell us your group size and luggage so we quote the right vehicle.",
      "Going to the Farasan Islands? We arrange the road leg in Jizan; the ferry is separate and booked on your own."
    ],
    faqs: [
      { question: "How do I get a taxi from Jizan airport to my hotel?", answer: "Pre-book a private transfer. Jizan Airport (GIZ) is about 5 km from central Jizan. Send your flight number on WhatsApp and we confirm one fixed fare and meet you at arrivals." },
      { question: "Can I hire a private driver in Jizan for the day?", answer: "Yes. Tell us the date, hours and places you need to visit and we confirm a fixed fare on WhatsApp before you book." },
      { question: "How far is Jizan from Abha?", answer: "About 200 km by road, roughly 2.5 hours of driving as the road descends from the Asir highlands to the coast. A private transfer is fixed-fare and door to door." },
      { question: "Is there a Jizan airport taxi at night?", answer: "Transfers can be booked 24/7, including late arrivals. Share your flight number and we plan the pickup around your landing." },
      { question: "Can a company book transfers in Jizan with an invoice?", answer: "Yes. Email an RFQ for a written quote. Corporate invoicing can be arranged through our sister company." }
    ],
    relatedLinks: [
      { href: "/routes/riyadh-to-jazan", label: "Riyadh to Jazan private car" },
      { href: "/airports/jizan-regional", label: "Jizan airport (GIZ) transfers" },
      { href: "/routes/abha-to-jizan", label: "Abha to Jizan private transfer" },
      { href: "/routes/jazan-to-jeddah", label: "Jazan to Jeddah and JED airport by private car" },
      { href: "/routes/jeddah-to-jazan", label: "Coming from Jeddah to Jazan" },
      { href: "/locations/abha", label: "Abha city transfers and mountain tours" },
      { href: "/fleet", label: "Vehicle categories" }
    ]
  },
  tabuk: {
    name: "Tabuk",
    nameAr: "تبوك",
    image: "/locations/tabuk-hero.webp",
    tagline: "Gateway to NEOM, the Red Sea & the Jordan Border",
    description: "Book a taxi or executive chauffeur service in Tabuk for airport transfers, business trips to NEOM, and cross-border journeys to Jordan via the Halat Ammar or Al Durrah crossing. Tabuk is the main air and road gateway to the NEOM giga-project, the Red Sea coast, and AlUla, making it a key hub for contractors, investors, and tourists heading north. Our drivers cover Tabuk Regional Airport (TUU), the historic Old Town and Tabuk Castle, Wadi Disah, Tayma, and the coastal towns of Haql and Duba — all with your fare confirmed before you book, no surge, day or night.",
    tldr: "Taxi Saudi Arabia arranges private transfer and executive chauffeur service in Tabuk — Tabuk Regional Airport (TUU) transfers, business trips to NEOM (~180 km), Red Sea coast runs to Duba and Haql, and cross-border transfers to the Jordan (Aqaba) border.",
    tldrFacts: [
      { label: "Airport", value: "TUU" },
      { label: "To NEOM", value: "~180 km" },
      { label: "To Aqaba, Jordan", value: "~270 km" },
      { label: "Pricing", value: "Quoted on WhatsApp" }
    ],
    attractions: [
      { name: "Tabuk Castle & Old Town", dist: "City Center" },
      { name: "Wadi Disah (Disah Valley)", dist: "~85 km" },
      { name: "Tayma Oasis", dist: "~90 km" },
      { name: "Haql & Gulf of Aqaba Coast", dist: "~230 km" },
      { name: "Tabuk Regional Airport (TUU)", dist: "~7 km" },
      { name: "NEOM Bay", dist: "~180 km" }
    ],
    tips: [
      "Tabuk Regional Airport (TUU) is the main air gateway for NEOM and the northern Red Sea coast — pre-book your meet & greet transfer.",
      "Jordan trips use the shorter crossing: Halat Ammar (~110 km north) for Amman, Petra and Wadi Rum; Al Durrah near Haql for Aqaba. Each passenger needs valid travel documents.",
      "Wadi Disah and Tayma are full-day trips — an executive SUV is the most comfortable option for the desert roads.",
      "Business and NEOM site visits are common — share your exact site or gate access details in advance."
    ],
    faqs: [
      { question: "How do I get from Tabuk Airport to NEOM?", answer: "We run transfers from Tabuk Regional Airport (TUU) directly to NEOM and NEOM Bay, about 180 km away — the main route used by contractors, investors, and visitors reaching the project." },
      { question: "Can I cross the border to Jordan from Tabuk?", answer: "Yes, we offer cross-border transfers from Tabuk to the Jordan border near Haql (Al Durrah crossing) and onward toward Aqaba, with Aqaba about 270 km from Tabuk city by road. Valid travel documents are required." },
      { question: "Is Tabuk a good base for visiting the Red Sea and AlUla?", answer: "Yes — Tabuk is the closest major airport hub to the Red Sea coast (Duba, Haql) and within reach of AlUla, making it a common stop for premium tourism and NEOM-related travel." },
      { question: "How much is a taxi from Tabuk Airport to the city?", answer: "A taxi from Tabuk Regional Airport (TUU) to the city centre is about 7 km, with meet & greet at arrivals and no surge pricing." },
      { question: "Is executive transport available in Tabuk 24/7?", answer: "Yes, we provide round-the-clock taxi and executive car service in Tabuk for airport transfers, NEOM business trips, and cross-border journeys — with your fare confirmed on WhatsApp before you book." }
    ],
    relatedLinks: [
      { href: "/routes/riyadh-to-tabuk", label: "Riyadh to Tabuk private car" },
      { href: "/routes/jeddah-to-tabuk", label: "Jeddah to Tabuk private car" },
      { href: "/routes/tabuk-to-madinah", label: "Tabuk to Madinah private car" },
      { href: "/locations/neom", label: "NEOM transportation guide" },
      { href: "/routes/tabuk-airport-to-neom", label: "Tabuk Airport to NEOM transfer" },
      { href: "/cross-border/saudi-to-jordan", label: "Tabuk to Jordan — Al Durrah border transfers" },
      { href: "/routes/tabuk-to-aqaba", label: "Tabuk to Aqaba border transfer" },
      { href: "/routes/tabuk-to-amman", label: "Tabuk to Amman, Jordan transfer" },
      { href: "/routes/tabuk-to-petra", label: "Tabuk to Petra, Jordan transfer" },
      { href: "/routes/tabuk-to-wadi-rum", label: "Tabuk to Wadi Rum, Jordan transfer" },
      { href: "/services/business-executive", label: "Private chauffeur & executive transport" }
    ]
  },
  abudhabi: {
    name: "Abu Dhabi",
    nameAr: "أبوظبي",
    image: "/locations/abudhabi-hero.webp",
    tagline: "The UAE Capital",
    description: "Book an Abu Dhabi private transfer and cross-border car service between Saudi Arabia and the UAE capital — most commonly the Riyadh to Abu Dhabi corridor (~850 km, ~8 hours) via the Al Batha–Ghuwaifat border crossing. This is a private, pre-booked service coordinated through our partner driver network, not a local Abu Dhabi taxi or licensed UAE operator. Executive sedans, full-size SUVs and vans are available, with your fare confirmed on WhatsApp before booking and a written quote available for corporate and delegation travel.",
    tldr: "Taxi Saudi Arabia arranges a private, pre-booked cross-border car service between Saudi Arabia and Abu Dhabi, the capital of the UAE — most commonly from Riyadh (~850 km, ~8 hours) via the Al Batha–Ghuwaifat border crossing. This is not a local Abu Dhabi taxi service; it is a coordinated cross-border transfer through our partner driver network, with your fare confirmed on WhatsApp before booking.",
    tldrFacts: [
      { label: "Riyadh corridor", value: "~850 km · ~8 hr" },
      { label: "Border crossing", value: "Al Batha / Ghuwaifat" },
      { label: "Vehicles", value: "Sedan · SUV · Van" },
      { label: "Pricing", value: "Quoted on WhatsApp" }
    ],
    attractions: [
      { name: "Sheikh Zayed Grand Mosque", dist: "City Area" },
      { name: "Louvre Abu Dhabi", dist: "Saadiyat Island" },
      { name: "Yas Island (Yas Marina Circuit)", dist: "Coastal" },
      { name: "Abu Dhabi Corniche", dist: "Waterfront" },
      { name: "Zayed International Airport (AUH)", dist: "Gateway" },
      { name: "Riyadh (via road)", dist: "~850 km" }
    ],
    tips: [
      "Carry a valid passport and confirm your UAE entry visa or eligibility before booking — share your details in advance so we can plan the border crossing.",
      "The Riyadh to Abu Dhabi drive takes about 8 hours including the Al Batha–Ghuwaifat border crossing — an executive sedan or SUV is recommended for the long-distance comfort.",
      "This is a pre-booked, cross-border private car service, not a local Abu Dhabi taxi — for trips only within the UAE, use a licensed local UAE operator.",
      "Corporate and delegation bookings should share company and passenger details in advance for a written quote."
    ],
    faqs: [
      { question: "Is there a private transfer from Saudi Arabia to Abu Dhabi?", answer: "Yes. We arrange a private, pre-booked car from Saudi Arabia to Abu Dhabi — most commonly the Riyadh to Abu Dhabi corridor, about 850 km via the Al Batha–Ghuwaifat border crossing. The fare is confirmed on WhatsApp before booking." },
      { question: "Do you operate as a local taxi company inside Abu Dhabi?", answer: "No. We arrange pre-booked cross-border transfers between Saudi Arabia and Abu Dhabi through our partner driver network. We are not a licensed local UAE taxi operator and do not run local Abu Dhabi city taxi service." },
      { question: "How far is Abu Dhabi from Riyadh by road?", answer: "Riyadh to Abu Dhabi is about 850 km, roughly an 8-hour drive including the Saudi–UAE border crossing at Al Batha (Saudi side) and Ghuwaifat (UAE side)." },
      { question: "What documents do I need to cross into the UAE for Abu Dhabi?", answer: "A valid passport and the correct UAE entry visa or eligibility. Share your details in advance so we can advise and prepare for a smooth crossing." },
      { question: "What vehicles are available for a Riyadh to Abu Dhabi transfer?", answer: "Executive sedan, full-size SUV, or van, depending on passengers and luggage. Share your group size when requesting a quote on WhatsApp." }
    ],
    relatedLinks: [
      { href: "/routes/riyadh-to-abudhabi", label: "Riyadh to Abu Dhabi — private car with driver" },
      { href: "/locations/riyadh", label: "Riyadh taxi & chauffeur service" },
      { href: "/locations/dammam", label: "Dammam taxi & Eastern Province transfers" },
      { href: "/locations/jeddah", label: "Jeddah taxi & private transfers" }
    ]
  },
  // Jordan in-country hub (added 2026-11-04). Owner confirmed 2026-10-31 (seo/facts.md): the Jordan partner covers all of Jordan.
  // Only sourced distances are used (Visit Jordan: Amman–Petra ~230 km, Aqaba–Petra ~125–130 km). Hero/OG are temporary crops of the Citadel photo — replace public/locations/amman-hero.webp and amman-og.webp with proper photos.
  amman: {
    name: "Amman",
    nameAr: "عمّان",
    image: "/locations/amman-hero.webp",
    tagline: "Private Transfers Across Jordan",
    description: "Book a private, pre-booked car in Jordan through our partner in Jordan: Queen Alia International Airport (AMM) to your Amman hotel, Amman to Petra, Wadi Rum or Aqaba, and onward from Aqaba. Combine it with a Saudi–Jordan cross-border leg from Tabuk, NEOM, AlUla or Madinah and receive one written quote for both. These are pre-booked private transfers with a professional driver at a fixed fare agreed before you travel, not street-hail taxis. Share your route, dates and passenger count on WhatsApp.",
    tldr: "Taxi Saudi Arabia arranges pre-booked private cars inside Jordan through its partner in Jordan: airport pickups at Queen Alia International Airport (AMM), Amman city transfers, and longer trips to Petra, Wadi Rum and Aqaba. The fare is a fixed fare confirmed on WhatsApp before you travel. You can add a Saudi–Jordan cross-border leg to the same quote.",
    tldrFacts: [
      { label: "Amman → Petra", value: "~230 km by road" },
      { label: "Aqaba → Petra", value: "~125–130 km by road" },
      { label: "Airport", value: "Queen Alia (AMM)" },
      { label: "Pricing", value: "Quoted on WhatsApp" }
    ],
    attractions: [
      { name: "Queen Alia International Airport (AMM)", dist: "Gateway" },
      { name: "Amman Citadel and the Temple of Hercules", dist: "Downtown Amman" },
      { name: "Petra", dist: "~230 km from Amman" },
      { name: "Wadi Rum", dist: "Southern Jordan" },
      { name: "Aqaba", dist: "Gulf of Aqaba" },
      { name: "Petra from Aqaba", dist: "~125–130 km" }
    ],
    tips: [
      "Send your flight number for Queen Alia (AMM) arrivals so the pickup is planned around your landing time. Meet & greet is provided at airport arrivals.",
      "Petra is a long day trip from Amman. Tell us if you prefer a transfer with an overnight stay near Petra or Wadi Rum.",
      "Coming from Saudi Arabia? Ask for the cross-border leg and the Jordan transfers in one written quote.",
      "For Wadi Rum camps, share the camp's meeting point; some camps collect guests from a meeting point rather than the camp itself.",
      "Every passenger needs a valid passport and the right to enter Jordan. Check official sources before travel; we do not arrange visas."
    ],
    faqs: [
      { question: "Can I book a private car with a driver in Jordan?", answer: "Yes. Through our partner in Jordan we arrange pre-booked private cars with a professional driver, for example Queen Alia International Airport (AMM) to your Amman hotel, or Amman to Petra, Wadi Rum or Aqaba. The fare is fixed and confirmed on WhatsApp before you travel." },
      { question: "Is this a local Amman taxi service?", answer: "No. These are pre-booked private transfers arranged through our partner in Jordan at a fixed fare agreed in advance, not street-hail taxis." },
      { question: "How far is Petra from Amman?", answer: "About 230 km by road, according to Visit Jordan, the official Jordan Tourism Board site. Plan around three hours of driving each way, plus time at the site." },
      { question: "How far is Petra from Aqaba?", answer: "About 125–130 km by road, around two hours, according to Visit Jordan." },
      { question: "Can you collect me from Queen Alia International Airport?", answer: "Yes. Send your flight number and we plan the pickup around your arrival. Meet & greet is provided at airport arrivals." },
      { question: "Can I combine a Saudi Arabia to Jordan transfer with Jordan transfers?", answer: "Yes. Book the cross-border leg from Tabuk, NEOM, AlUla or Madinah together with your Jordan transfers and we quote both in one written offer." }
    ],
    relatedLinks: [
      { href: "/cross-border/saudi-to-jordan", label: "Saudi to Jordan private transfers" },
      { href: "/routes/amman-to-tabuk", label: "Amman to Tabuk" },
      { href: "/routes/tabuk-to-amman", label: "Tabuk to Amman" },
      { href: "/routes/tabuk-to-petra", label: "Tabuk to Petra" },
      { href: "/routes/haql-to-aqaba", label: "Haql to Aqaba" }
    ]
  }
};

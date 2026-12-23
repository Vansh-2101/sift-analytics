import type { Account } from './model'

export const accounts: Account[] = [
  {
    "company": "KreditBee",
    "sector": "Fintech",
    "status": "prospect",
    "confidence": "High",
    "platforms": "Android",
    "evidence": [
      {
        "claim": "KreditBee offers personal loan applications and UPI payments in its Android app",
        "url": "https://play.google.com/store/apps/details?id=com.kreditbee.android",
        "source": "Developer listing on Google Play",
        "date": "2026-12-23",
        "type": "developer_listing"
      },
      {
        "claim": "The privacy notice describes customer KYC and credit-report consent.",
        "url": "https://kb-docs.kreditbee.in/kreditbee/privacy/latest/KreditBee%20Privacy%20Policy%20English.pdf#page=16",
        "source": "Company publication",
        "date": "2026-12-23",
        "type": "company_publication"
      }
    ],
    "scores": [
      4,
      5,
      5,
      4,
      4
    ],
    "persona": "Lending or payments QA lead",
    "useCase": "Credit and payment state",
    "angle": "Run a loan application and separately verify the state after a UPI payment.",
    "rationale": [
      "Loan application includes verification and the app also offers UPI.",
      "Loans and UPI involve financial commitments.",
      "The Android listing describes in-app application and payments.",
      "The disclosure identifies KYC and credit-report checkpoints.",
      "Credit verification and UPI are separate coverage candidates."
    ]
  },
  {
    "company": "Navi",
    "sector": "Fintech",
    "status": "prospect",
    "confidence": "High",
    "platforms": "Android",
    "evidence": [
      {
        "claim": "Navi's app supports UPI payments, investments and insurance",
        "url": "https://play.google.com/store/apps/details?id=com.naviapp",
        "source": "Developer listing on Google Play",
        "date": "2026-12-23",
        "type": "developer_listing"
      },
      {
        "claim": "The developer listing describes UPI Lite as well as investing and insurance.",
        "url": "https://play.google.com/store/apps/details?hl=hi&id=com.naviapp",
        "source": "Developer listing on Google Play",
        "date": "2026-12-23",
        "type": "developer_listing"
      }
    ],
    "scores": [
      5,
      5,
      5,
      3,
      5
    ],
    "persona": "Head of QA",
    "useCase": "Payment and investment state",
    "angle": "Validate UPI confirmation and investment order status in two small, independent tests.",
    "rationale": [
      "UPI, investments and insurance are separate stateful journeys.",
      "UPI and investing move funds.",
      "UPI Lite is listed in the mobile app.",
      "Payment and investment orders end in separate kinds of state.",
      "Payments, insurance and investment need different completion checks."
    ]
  },
  {
    "company": "slice",
    "sector": "Fintech",
    "status": "prospect",
    "confidence": "High",
    "platforms": "Mobile",
    "evidence": [
      {
        "claim": "slice offers savings accounts, UPI and borrowing",
        "url": "https://slice.bank.in/",
        "source": "slice product page",
        "date": "2026-12-23",
        "type": "company_publication"
      },
      {
        "claim": "slice describes borrowing to a savings balance or paying a merchant via UPI.",
        "url": "https://slice.bank.in/digital-lending-disclosures",
        "source": "slice digital lending disclosures",
        "date": "2026-12-23",
        "type": "company_publication"
      }
    ],
    "scores": [
      5,
      5,
      5,
      3,
      5
    ],
    "persona": "Banking QA lead",
    "useCase": "Banking journey coverage",
    "angle": "Test the handoff from account setup to a first payment, then verify its recorded status.",
    "rationale": [
      "Savings, borrowing and merchant UPI connect through where the credit goes.",
      "Credit drawdowns and merchant payments affect balances.",
      "Merchant UPI is a documented borrowing path.",
      "Credit can end in a deposit or merchant payment.",
      "Savings, credit and UPI have distinct completion paths."
    ]
  },
  {
    "company": "CRED",
    "sector": "Fintech",
    "status": "prospect",
    "confidence": "High",
    "platforms": "Mobile",
    "evidence": [
      {
        "claim": "CRED offers credit card bill payments and UPI payments",
        "url": "https://cred.club/",
        "source": "CRED product page",
        "date": "2026-12-23",
        "type": "company_publication"
      },
      {
        "claim": "CRED documents QR scanning and eligible RuPay card linking.",
        "url": "https://cred.club/upi-on-credit",
        "source": "Company publication",
        "date": "2026-12-23",
        "type": "company_publication"
      }
    ],
    "scores": [
      4,
      5,
      5,
      4,
      4
    ],
    "persona": "Payments QA lead",
    "useCase": "Payment and receipt state",
    "angle": "Use one card-bill payment to demonstrate real-device execution and confirmation checks.",
    "rationale": [
      "Eligible card linking precedes merchant payments.",
      "Card bill payment and merchant UPI affect funds.",
      "Merchant QR scanning uses the phone camera.",
      "Card eligibility, linking and PIN are distinct checkpoints.",
      "QR and card-bill paths end in different states."
    ]
  },
  {
    "company": "Jupiter",
    "sector": "Fintech",
    "status": "prospect",
    "confidence": "High",
    "platforms": "Mobile",
    "evidence": [
      {
        "claim": "Jupiter offers savings, payments, and money management through its app",
        "url": "https://jupiter.money/",
        "source": "Jupiter product page",
        "date": "2026-12-23",
        "type": "company_publication"
      },
      {
        "claim": "Jupiter documents Wallet eligibility, merchant QR payments and savings Pots.",
        "url": "https://jupiter.money/jupiter-wallet/",
        "source": "Jupiter Wallet product page",
        "date": "2026-12-23",
        "type": "company_publication"
      }
    ],
    "scores": [
      4,
      5,
      5,
      3,
      4
    ],
    "persona": "Mobile engineering lead",
    "useCase": "Account and payment state",
    "angle": "Start with a payment and verify that it appears in the user's activity.",
    "rationale": [
      "Wallet and savings Pots provide distinct balance journeys.",
      "Wallet transfers and payments move funds.",
      "Merchant QR scanning uses phone context.",
      "Eligibility, balance and merchant confirmation are distinct checkpoints.",
      "Wallet, Pots and account activity provide different coverage slices."
    ]
  },
  {
    "company": "MobiKwik",
    "sector": "Fintech",
    "status": "prospect",
    "confidence": "Medium",
    "platforms": "Android and iOS",
    "evidence": [
      {
        "claim": "MobiKwik offers Android and iPhone apps for payments and wallet services",
        "url": "https://www.mobikwik.com/apps",
        "source": "MobiKwik product page",
        "date": "2026-12-23",
        "type": "company_publication"
      }
    ],
    "scores": [
      4,
      5,
      5,
      3,
      4
    ],
    "persona": "Payments QA lead",
    "useCase": "Wallet and payment state",
    "angle": "Run the same wallet payment on both platforms and verify the receipt.",
    "rationale": [
      "Wallet and bill pay lead into separate stateful paths.",
      "Wallet and bill payments affect funds.",
      "Android and iPhone are listed for the mobile payment app.",
      "Wallet balance and transaction confirmation are separate states.",
      "Wallet and bill payments warrant independent checks."
    ]
  },
  {
    "company": "Paytm",
    "sector": "Fintech",
    "status": "prospect",
    "confidence": "High",
    "platforms": "Mobile",
    "evidence": [
      {
        "claim": "Paytm offers UPI transfers, mobile recharges and bill payments",
        "url": "https://paytm.com/",
        "source": "Paytm product page",
        "date": "2026-12-23",
        "type": "company_publication"
      },
      {
        "claim": "Paytm describes consumer and merchant payments as its core business.",
        "url": "https://paytm.com/document/ir/financial-results/fy2025-26/Paytm_Earnings_Presentation_Oct-2025_USD.pdf",
        "source": "Company publication",
        "date": "2026-12-23",
        "type": "company_publication"
      }
    ],
    "scores": [
      5,
      5,
      5,
      3,
      5
    ],
    "persona": "Payments QA lead",
    "useCase": "Payment and biller state",
    "angle": "Show a bill payment test that checks confirmation and final status separately.",
    "rationale": [
      "Transfers, recharges and bill payments branch by task.",
      "UPI and bill payments move funds.",
      "Phone UPI anchors the transfer journey.",
      "Transfer and biller flows use distinct status checkpoints.",
      "Recharges, transfers and billers end in different confirmations."
    ]
  },
  {
    "company": "PhonePe",
    "sector": "Fintech",
    "status": "prospect",
    "confidence": "High",
    "platforms": "Mobile",
    "evidence": [
      {
        "claim": "PhonePe supports UPI transfers and bill payments",
        "url": "https://www.phonepe.com/payments/",
        "source": "PhonePe product page",
        "date": "2026-12-23",
        "type": "company_publication"
      },
      {
        "claim": "PhonePe lists merchant payments, lending and insurance distribution alongside consumer payments.",
        "url": "https://www.phonepe.com/pressstatic/About_Phone_Pe_b9e0a54e8e.pdf",
        "source": "Company publication",
        "date": "2026-12-23",
        "type": "company_publication"
      }
    ],
    "scores": [
      4,
      5,
      5,
      3,
      4
    ],
    "persona": "Payments QA lead",
    "useCase": "Payment and receipt state",
    "angle": "Start with a UPI transfer and assert the status after the confirmation screen.",
    "rationale": [
      "UPI transfers and bill payments offer distinct stateful outcomes.",
      "Transfers and bill payments move funds.",
      "UPI is central to the mobile payment proposition.",
      "Transfer and biller flows end with different confirmation paths.",
      "Consumer payments include adjacent transfer and biller scenarios."
    ]
  },
  {
    "company": "Zerodha",
    "sector": "Investing",
    "status": "prospect",
    "confidence": "Medium",
    "platforms": "Web and mobile",
    "evidence": [
      {
        "claim": "Zerodha offers order placement and market monitoring through Kite on web and mobile",
        "url": "https://zerodha.com/products/kite",
        "source": "Zerodha product page",
        "date": "2026-12-23",
        "type": "company_publication"
      }
    ],
    "scores": [
      4,
      5,
      3,
      3,
      4
    ],
    "persona": "Trading platform QA lead",
    "useCase": "Order lifecycle checks",
    "angle": "Demonstrate an order lifecycle using a test environment, with a separate check of the final order state."
  },
  {
    "company": "Groww",
    "sector": "Investing",
    "status": "prospect",
    "confidence": "High",
    "platforms": "Android",
    "evidence": [
      {
        "claim": "Groww supports stock trading, mutual funds and IPO applications in its app",
        "url": "https://play.google.com/store/apps/details?id=com.nextbillion.groww",
        "source": "Developer listing on Google Play",
        "date": "2026-12-23",
        "type": "developer_listing"
      },
      {
        "claim": "Groww offers Android and iOS downloads for its trading app.",
        "url": "https://groww.in/trading-app",
        "source": "Company publication",
        "date": "2026-12-23",
        "type": "company_publication"
      }
    ],
    "scores": [
      4,
      5,
      4,
      3,
      5
    ],
    "persona": "Trading platform QA lead",
    "useCase": "Order lifecycle checks",
    "angle": "Use distinct fixtures for stock order and IPO application states."
  },
  {
    "company": "Zepto",
    "sector": "Commerce",
    "status": "prospect",
    "confidence": "Medium",
    "platforms": "Android",
    "evidence": [
      {
        "claim": "Zepto offers in-app ordering for rapid delivery across multiple grocery categories",
        "url": "https://play.google.com/store/apps/details?id=com.zeptoconsumerapp",
        "source": "Developer listing on Google Play",
        "date": "2026-12-23",
        "type": "developer_listing"
      }
    ],
    "scores": [
      4,
      3,
      4,
      3,
      4
    ],
    "persona": "Mobile engineering lead",
    "useCase": "Order and fulfilment state",
    "angle": "Test an order across availability, checkout and confirmation."
  },
  {
    "company": "Blinkit",
    "sector": "Commerce",
    "status": "prospect",
    "confidence": "High",
    "platforms": "Android",
    "evidence": [
      {
        "claim": "Blinkit offers grocery ordering and multiple checkout options including UPI and cash on delivery",
        "url": "https://play.google.com/store/apps/details?id=com.grofers.customerapp",
        "source": "Developer listing on Google Play",
        "date": "2026-12-23",
        "type": "developer_listing"
      },
      {
        "claim": "Eternal describes Blinkit as an on-demand delivery marketplace.",
        "url": "https://nsearchives.nseindia.com/corporate/ZOMATO_24072025202057_EternalNoticeAnnual_Report202425Signed.pdf",
        "source": "Company publication",
        "date": "2026-12-23",
        "type": "company_publication"
      }
    ],
    "scores": [
      4,
      3,
      4,
      4,
      4
    ],
    "persona": "Checkout QA lead",
    "useCase": "Checkout variants",
    "angle": "Compare UPI and cash-on-delivery paths using the same basket."
  },
  {
    "company": "Swiggy",
    "sector": "Commerce",
    "status": "prospect",
    "confidence": "High",
    "platforms": "Android",
    "evidence": [
      {
        "claim": "Swiggy's app offers food ordering, grocery delivery, dining and pickup and delivery",
        "url": "https://play.google.com/store/apps/details?id=in.swiggy.android",
        "source": "Developer listing on Google Play",
        "date": "2026-12-23",
        "type": "developer_listing"
      },
      {
        "claim": "Swiggy's iOS listing describes order tracking and several payment options.",
        "url": "https://apps.apple.com/in/app/swiggy-food-instamart-dineout/id989540920",
        "source": "Developer listing on the App Store",
        "date": "2026-12-23",
        "type": "developer_listing"
      }
    ],
    "scores": [
      5,
      3,
      4,
      4,
      5
    ],
    "persona": "Head of QA",
    "useCase": "Order and fulfilment state",
    "angle": "Start with one food order and one grocery order and compare confirmation and fulfilment assertions."
  },
  {
    "company": "Meesho",
    "sector": "Commerce",
    "status": "prospect",
    "confidence": "Medium",
    "platforms": "Android",
    "evidence": [
      {
        "claim": "Meesho offers in-app shopping across categories",
        "url": "https://play.google.com/store/apps/details?id=com.meesho.supply",
        "source": "Developer listing on Google Play",
        "date": "2026-12-23",
        "type": "developer_listing"
      }
    ],
    "scores": [
      3,
      3,
      4,
      2,
      3
    ],
    "persona": "Checkout QA lead",
    "useCase": "Checkout variants",
    "angle": "Use a small basket to demonstrate repeatable checkout confirmation."
  },
  {
    "company": "bigbasket",
    "sector": "Commerce",
    "status": "prospect",
    "confidence": "Medium",
    "platforms": "Android",
    "evidence": [
      {
        "claim": "bigbasket offers groceries through its app",
        "url": "https://play.google.com/store/apps/details?id=com.bigbasket.mobileapp",
        "source": "Developer listing on Google Play",
        "date": "2026-12-23",
        "type": "developer_listing"
      }
    ],
    "scores": [
      3,
      3,
      4,
      2,
      3
    ],
    "persona": "Checkout QA lead",
    "useCase": "Order and fulfilment state",
    "angle": "Check that checkout ends with the order visible to the customer."
  },
  {
    "company": "Urban Company",
    "sector": "Local services",
    "status": "prospect",
    "confidence": "Medium",
    "platforms": "Android",
    "evidence": [
      {
        "claim": "Urban Company offers app booking for home cleaning, beauty and appliance repair",
        "url": "https://play.google.com/store/apps/details?id=com.urbanclap.urbanclap",
        "source": "Developer listing on Google Play",
        "date": "2026-12-23",
        "type": "developer_listing"
      }
    ],
    "scores": [
      4,
      3,
      4,
      3,
      4
    ],
    "persona": "Marketplace QA lead",
    "useCase": "Booking and confirmation",
    "angle": "Test booking confirmation across two service categories."
  },
  {
    "company": "Rapido",
    "sector": "Mobility and logistics",
    "status": "prospect",
    "confidence": "Medium",
    "platforms": "Android",
    "evidence": [
      {
        "claim": "Rapido offers bike-taxi, auto and cab bookings in its app",
        "url": "https://play.google.com/store/apps/details?id=com.rapido.passenger",
        "source": "Developer listing on Google Play",
        "date": "2026-12-23",
        "type": "developer_listing"
      }
    ],
    "scores": [
      4,
      4,
      5,
      4,
      4
    ],
    "persona": "Mobile engineering lead",
    "useCase": "Location-dependent booking",
    "angle": "Vary pickup conditions across device runs and verify the ride status after booking."
  },
  {
    "company": "Porter",
    "sector": "Mobility and logistics",
    "status": "prospect",
    "confidence": "High",
    "platforms": "Web and Android",
    "evidence": [
      {
        "claim": "Porter offers on-demand goods transport with multiple vehicle options",
        "url": "https://porter.in/",
        "source": "Porter product page",
        "date": "2026-12-23",
        "type": "company_publication"
      },
      {
        "claim": "Porter's driver app supports trip requests, earnings tracking and payouts.",
        "url": "https://play.google.com/store/apps/details?id=com.theporter.android.driverapp",
        "source": "Company publication",
        "date": "2026-12-23",
        "type": "developer_listing"
      }
    ],
    "scores": [
      4,
      3,
      4,
      3,
      4
    ],
    "persona": "Marketplace QA lead",
    "useCase": "Dispatch and delivery state",
    "angle": "Test one booking for each of two vehicle types, with a separate assertion of booking status."
  },
  {
    "company": "MakeMyTrip",
    "sector": "Travel",
    "status": "prospect",
    "confidence": "Medium",
    "platforms": "Android",
    "evidence": [
      {
        "claim": "MakeMyTrip offers flight, hotel, bus and train bookings in its app",
        "url": "https://play.google.com/store/apps/details?id=com.makemytrip",
        "source": "Developer listing on Google Play",
        "date": "2026-12-23",
        "type": "developer_listing"
      }
    ],
    "scores": [
      5,
      4,
      4,
      4,
      5
    ],
    "persona": "Booking platform QA lead",
    "useCase": "Booking and fulfilment state",
    "angle": "Run one hotel and one rail scenario, each with explicit assertions for confirmation.",
    "rationale": [
      "Several inventory types support product-specific bookings.",
      "Travel reservations are date-sensitive.",
      "The developer lists a full mobile booking experience.",
      "Rail, hotel and flight bookings use different confirmation states.",
      "Flight, hotel, rail and bus warrant separate transaction checks."
    ]
  },
  {
    "company": "ixigo",
    "sector": "Travel",
    "status": "prospect",
    "confidence": "High",
    "platforms": "Android",
    "evidence": [
      {
        "claim": "ixigo supports train booking, PNR and waitlist status, and live train tracking",
        "url": "https://play.google.com/store/apps/details?id=com.ixigo.train.ixitrain",
        "source": "Developer listing on Google Play",
        "date": "2026-12-23",
        "type": "developer_listing"
      },
      {
        "claim": "ixigo also lists flights, hotels and buses on its site.",
        "url": "https://www.ixigo.com/",
        "source": "Company publication",
        "date": "2026-12-23",
        "type": "company_publication"
      }
    ],
    "scores": [
      5,
      4,
      4,
      4,
      5
    ],
    "persona": "Booking platform QA lead",
    "useCase": "Booking and fulfilment state",
    "angle": "Use confirmed and waitlisted fixtures to test the booking-to-status transition.",
    "rationale": [
      "Train booking leads into PNR and waitlist status.",
      "Booking dates and waitlist outcomes matter to travellers.",
      "The listing documents booking and live mobile tracking.",
      "Waitlist transitions and live location create distinct states.",
      "Rail and bus bookings have different acceptance paths."
    ]
  },
  {
    "company": "redBus",
    "sector": "Travel",
    "status": "prospect",
    "confidence": "Medium",
    "platforms": "Web and mobile",
    "evidence": [
      {
        "claim": "redBus offers bus, train and hotel booking and promotes its mobile app",
        "url": "https://www.redbus.in/",
        "source": "redBus product page",
        "date": "2026-12-23",
        "type": "company_publication"
      }
    ],
    "scores": [
      5,
      4,
      3,
      3,
      4
    ],
    "persona": "Booking platform QA lead",
    "useCase": "Booking and fulfilment state",
    "angle": "Use two booking types and assert the passenger confirmation for each."
  },
  {
    "company": "Cleartrip",
    "sector": "Travel",
    "status": "prospect",
    "confidence": "Medium",
    "platforms": "Android",
    "evidence": [
      {
        "claim": "Cleartrip offers flight, hotel, bus and train bookings through its app",
        "url": "https://play.google.com/store/apps/details?id=com.cleartrip.android",
        "source": "Developer listing on Google Play",
        "date": "2026-12-23",
        "type": "developer_listing"
      }
    ],
    "scores": [
      5,
      4,
      4,
      3,
      5
    ],
    "persona": "Booking platform QA lead",
    "useCase": "Booking and fulfilment state",
    "angle": "Compare flight and hotel booking confirmation under controlled conditions."
  },
  {
    "company": "IndiGo",
    "sector": "Travel",
    "status": "prospect",
    "confidence": "High",
    "platforms": "Android",
    "evidence": [
      {
        "claim": "IndiGo's app offers flight and hotel booking and flight check-in",
        "url": "https://play.google.com/store/apps/details?id=in.goindigo.android",
        "source": "Developer listing on Google Play",
        "date": "2026-12-23",
        "type": "developer_listing"
      },
      {
        "claim": "IndiGo describes web and app booking with paid add-ons in its annual report.",
        "url": "https://nsearchives.nseindia.in/annual_reports/AR_30032_INDIGO_2025_2026_A_16514151_28072026132713.pdf",
        "source": "Company publication",
        "date": "2026-12-23",
        "type": "company_publication"
      }
    ],
    "scores": [
      5,
      4,
      4,
      4,
      4
    ],
    "persona": "Mobile engineering lead",
    "useCase": "Booking and check-in state",
    "angle": "Use an existing ticket fixture to demonstrate check-in and its confirmation state."
  },
  {
    "company": "Practo",
    "sector": "Healthtech",
    "status": "prospect",
    "confidence": "Medium",
    "platforms": "Android",
    "evidence": [
      {
        "claim": "Practo offers doctor search and appointment booking",
        "url": "https://play.google.com/store/apps/dev?id=8723049441097578550",
        "source": "Practo developer profile on Google Play",
        "date": "2026-12-23",
        "type": "developer_listing"
      }
    ],
    "scores": [
      3,
      4,
      3,
      2,
      3
    ],
    "persona": "Product engineering lead",
    "useCase": "Appointment confirmation",
    "angle": "Test search-to-booking with two appointment configurations."
  },
  {
    "company": "Apollo 24/7",
    "sector": "Healthtech",
    "status": "prospect",
    "confidence": "Medium",
    "platforms": "Web",
    "evidence": [
      {
        "claim": "Apollo 24/7 offers online consultations, pharmacy orders and home lab-test booking",
        "url": "https://www.apollo247.com/",
        "source": "Apollo 24/7 product page",
        "date": "2026-12-23",
        "type": "company_publication"
      }
    ],
    "scores": [
      5,
      4,
      4,
      3,
      5
    ],
    "persona": "Head of QA",
    "useCase": "Care booking and order state",
    "angle": "Use a lab booking as the first demo and assert the appointment confirmation."
  },
  {
    "company": "PharmEasy",
    "sector": "Healthtech",
    "status": "prospect",
    "confidence": "Medium",
    "platforms": "Web and mobile",
    "evidence": [
      {
        "claim": "PharmEasy offers medicine orders through its website and app",
        "url": "https://pharmeasy.in/about-us",
        "source": "PharmEasy product page",
        "date": "2026-12-23",
        "type": "company_publication"
      }
    ],
    "scores": [
      3,
      4,
      3,
      2,
      3
    ],
    "persona": "Checkout QA lead",
    "useCase": "Order and fulfilment state",
    "angle": "Demonstrate a medicine order using a test product and confirm the order status."
  },
  {
    "company": "MediBuddy",
    "sector": "Healthtech",
    "status": "prospect",
    "confidence": "Medium",
    "platforms": "Mobile",
    "evidence": [
      {
        "claim": "MediBuddy offers digital access to consultations, medicines and diagnostics",
        "url": "https://www.medibuddy.in/blog/what-is-medibuddy-indias-largest-digital-healthcare-company-explained/",
        "source": "MediBuddy product page",
        "date": "2026-12-23",
        "type": "company_publication"
      }
    ],
    "scores": [
      4,
      4,
      4,
      3,
      4
    ],
    "persona": "Product engineering lead",
    "useCase": "Care booking and order state",
    "angle": "Choose one consultation flow and confirm the booking at the end."
  },
  {
    "company": "HealthifyMe",
    "sector": "Healthtech",
    "status": "prospect",
    "confidence": "Medium",
    "platforms": "iOS",
    "evidence": [
      {
        "claim": "Healthify uses the phone camera to log meals in its app",
        "url": "https://apps.apple.com/in/app/healthify-ai-calorie-tracker/id943712366",
        "source": "HealthifyMe product page",
        "date": "2026-12-23",
        "type": "developer_listing"
      }
    ],
    "scores": [
      3,
      1,
      5,
      3,
      2
    ],
    "persona": "Mobile engineering lead",
    "useCase": "Camera and permission coverage",
    "angle": "Exercise camera access and verify meal logging across permission states."
  },
  {
    "company": "cult.fit",
    "sector": "Consumer",
    "status": "prospect",
    "confidence": "Medium",
    "platforms": "Android",
    "evidence": [
      {
        "claim": "cult.fit offers fitness membership and workouts in its app",
        "url": "https://play.google.com/store/apps/details?id=fit.cure.android",
        "source": "Developer listing on Google Play",
        "date": "2026-12-23",
        "type": "developer_listing"
      }
    ],
    "scores": [
      3,
      3,
      4,
      2,
      3
    ],
    "persona": "Mobile engineering lead",
    "useCase": "Membership and booking",
    "angle": "Demonstrate a membership or booking test on a real phone."
  },
  {
    "company": "RocketPay",
    "sector": "Fintech",
    "status": "customer",
    "confidence": "High",
    "platforms": "Mobile",
    "evidence": [
      {
        "claim": "Quash reports RocketPay used app and backend checks across Android devices for collections and reduced the regression run from 7 hours to 55 minutes.",
        "url": "https://quashbugs.com/fintech",
        "source": "Quash fintech customer evidence",
        "date": "2026-12-23",
        "type": "quash_publication"
      }
    ],
    "scores": [
      5,
      5,
      5,
      5,
      5
    ],
    "persona": "",
    "useCase": "",
    "angle": ""
  },
  {
    "company": "Navadhan Capital",
    "sector": "Fintech",
    "status": "customer",
    "confidence": "High",
    "platforms": "Mobile",
    "evidence": [
      {
        "claim": "Quash reports loan-flow regression at Navadhan Capital went from 6 hours to 30 minutes, across 8 device configurations.",
        "url": "https://quashbugs.com/fintech",
        "source": "Quash fintech customer evidence",
        "date": "2026-12-23",
        "type": "quash_publication"
      }
    ],
    "scores": [
      4,
      5,
      5,
      4,
      4
    ],
    "persona": "",
    "useCase": "",
    "angle": ""
  },
  {
    "company": "Yuna",
    "sector": "Healthtech",
    "status": "customer",
    "confidence": "High",
    "platforms": "Mobile",
    "evidence": [
      {
        "claim": "Quash reports Yuna reduced full regression from 3 days to 2.5 hours and expanded language coverage from 3 to 8.",
        "url": "https://quashbugs.com/fintech",
        "source": "Quash fintech customer evidence",
        "date": "2026-12-23",
        "type": "quash_publication"
      }
    ],
    "scores": [
      4,
      1,
      4,
      5,
      4
    ],
    "persona": "",
    "useCase": "",
    "angle": ""
  },
  {
    "company": "Sunfox",
    "sector": "Healthtech",
    "status": "customer",
    "confidence": "High",
    "platforms": "Mobile",
    "evidence": [
      {
        "claim": "Quash reports Sunfox automated result-card validation for its ECG app and recorded 469 automated runs over three months.",
        "url": "https://quashbugs.com/fintech",
        "source": "Quash fintech customer evidence",
        "date": "2026-12-23",
        "type": "quash_publication"
      }
    ],
    "scores": [
      3,
      4,
      5,
      4,
      4
    ],
    "persona": "",
    "useCase": "",
    "angle": ""
  },
  {
    "company": "Dezerv",
    "sector": "Investing",
    "status": "existing_quash_evidence",
    "confidence": "High",
    "platforms": "Unknown",
    "evidence": [
      {
        "claim": "Quash displays the Dezerv logo on its fintech product page.",
        "url": "https://quashbugs.com/fintech",
        "source": "Quash fintech customer evidence",
        "date": "2026-12-23",
        "type": "quash_publication"
      }
    ],
    "scores": [
      0,
      0,
      0,
      0,
      0
    ],
    "persona": "",
    "useCase": "",
    "angle": ""
  },
  {
    "company": "Simplify Money",
    "sector": "Investing",
    "status": "existing_quash_evidence",
    "confidence": "High",
    "platforms": "Unknown",
    "evidence": [
      {
        "claim": "Quash displays Simplify Money among the fintech teams on its product page.",
        "url": "https://quashbugs.com/fintech",
        "source": "Quash fintech customer evidence",
        "date": "2026-12-23",
        "type": "quash_publication"
      }
    ],
    "scores": [
      0,
      0,
      0,
      0,
      0
    ],
    "persona": "",
    "useCase": "",
    "angle": ""
  }
]

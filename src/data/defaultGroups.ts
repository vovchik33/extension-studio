/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DomainGroup } from "../types";

export const DEFAULT_GROUPS: DomainGroup[] = [
  {
    id: "group-ai",
    name: "AI & Machine Learning",
    domains: [
      "openai.com", "chatgpt.com", "claude.ai", "anthropic.com", "ai.google.com",
      "gemini.google.com", "bard.google.com", "perplexity.ai", "copilot.microsoft.com",
      "github.com/copilot", "cursor.sh", "character.ai", "groq.com", "jasper.ai",
      "notion.ai", "midjourney.com", "stability.ai", "runwayml.com", "leonardo.ai",
      "dalle.openai.com", "replicate.com", "huggingface.co", "kaggle.com",
      "tensorflow.org", "pytorch.org", "paperswithcode.com", "together.ai",
      "mistral.ai", "cursor.com"
    ],
    tags: ["work", "ai"],
    active: true,
    color: "#8B5CF6"
  },
  {
    id: "group-design",
    name: "Design Tools",
    domains: [
      "figma.com", "adobe.com", "sketch.com", "canva.com", "invisionapp.com",
      "framer.com", "penpot.app", "whimsical.com", "miro.com", "dribbble.com",
      "behance.com", "ui8.net", "unsplash.com", "pexels.com", "pixabay.com",
      "esotericsoftware.com"
    ],
    tags: ["work", "design"],
    active: true,
    color: "#EC4899"
  },
  {
    id: "group-dev",
    name: "Development",
    domains: [
      "github.com", "gitlab.com", "bitbucket.org", "atlassian.com", "jira.com",
      "confluence.com", "stackoverflow.com", "stackexchange.com", "npmjs.com",
      "docker.com", "kubernetes.io", "aws.amazon.com", "azure.microsoft.com",
      "cloud.google.com", "vercel.com", "netlify.com", "heroku.com", "circleci.com",
      "jenkins.io", "travis-ci.com", "codecov.io", "sonarqube.org", "roblox.com"
    ],
    tags: ["work", "dev"],
    active: true,
    color: "#3B82F6"
  },
  {
    id: "group-cloud",
    name: "Cloud Storage",
    domains: [
      "drive.google.com", "dropbox.com", "onedrive.com", "icloud.com", "box.com",
      "mega.nz", "pcloud.com", "mediafire.com"
    ],
    tags: ["work", "cloud"],
    active: true,
    color: "#06B6D4"
  },
  {
    id: "group-finance",
    name: "Banking & Finance",
    domains: [
      "paypal.com", "stripe.com", "visa.com", "mastercard.com", "americanexpress.com",
      "coinbase.com", "binance.com", "robinhood.com", "schwab.com", "fidelity.com"
    ],
    tags: ["personal", "finance"],
    active: true,
    color: "#10B981"
  },
  {
    id: "group-google",
    name: "Google",
    domains: [
      "google.com", "google.co.uk", "google.bg", "google.com.ua"
    ],
    tags: ["personal", "google"],
    active: true,
    color: "#EF4444"
  },
  {
    id: "group-media",
    name: "Media",
    domains: [
      "spotify.com", "youtube.com", "apple.com/music", "soundcloud.com", "pandora.com",
      "deezer.com", "tidal.com", "bandcamp.com", "kinogo.luxury"
    ],
    tags: ["personal", "media"],
    active: true,
    color: "#f50a0a"
  },
  {
    id: "group-jobs",
    name: "Jobs",
    domains: [
      // International job boards. Keep LinkedIn limited to job-search pages.
      "linkedin.com/jobs", "indeed.com", "glassdoor.com",
      "wellfound.com", "weworkremotely.com", "remoteok.com",
      // Ukraine.
      "work.ua", "robota.ua", "djinni.co", "jobs.dou.ua", "happymonday.ua",
      // Bulgaria.
      "jobs.bg", "zaplata.bg", "jobtiger.bg", "rabota.bg", "dev.bg", "jobs.government.bg",
      // Romania.
      "ejobs.ro", "bestjobs.eu", "hipo.ro", "undelucram.ro",
      // Poland.
      "pracuj.pl", "praca.pl", "justjoin.it", "nofluffjobs.com",
      "rocketjobs.pl", "theprotocol.it",
      // Germany. Limit the public employment agency to its job-search section.
      "stepstone.de", "de.indeed.com", "arbeitsagentur.de/jobsuche",
      "jobs.meinestadt.de", "stellenanzeigen.de", "jobware.de",
      // Spain.
      "infojobs.net", "infoempleo.com", "tecnoempleo.com",
      "es.indeed.com", "empleate.gob.es",
      // United Kingdom.
      "reed.co.uk", "totaljobs.com", "cv-library.co.uk", "uk.indeed.com",
      "jobs.ac.uk", "findajob.dwp.gov.uk", "civilservicejobs.service.gov.uk", "jobs.nhs.uk",
      // United States.
      "usajobs.gov", "ziprecruiter.com", "dice.com", "themuse.com",
      // Japan. Use job-specific subdomains for Rikunabi and Mynavi.
      "jp.indeed.com", "doda.jp", "next.rikunabi.com", "job.rikunabi.com",
      "tenshoku.mynavi.jp", "job.mynavi.jp", "daijob.com"
    ],
    tags: ["work", "jobs"],
    active: true,
    color: "#6366F1"
  },
  {
    id: "group-government",
    name: "Government Services",
    domains: [
      // Ukraine: 10 core public-service sites.
      "*.diia.gov.ua", // Diia public services.
      "*.tax.gov.ua", // Tax service.
      "*.pfu.gov.ua", // Pensions and social insurance.
      "*.dmsu.gov.ua", // Migration and identity documents.
      "*.hsc.gov.ua", // Driving and vehicle services.
      "*.moz.gov.ua", // Health ministry.
      "*.dcz.gov.ua", // Employment service.
      "*.minjust.gov.ua", // Justice and registers.
      "*.court.gov.ua", // Court services.
      "*.kmu.gov.ua", // Government portal.
      // Bulgaria: 10 core public-service sites.
      "*.egov.bg", // National e-government services.
      "*.nra.bg", // Taxes and social contributions.
      "*.noi.bg", // Pensions and social security.
      "*.nhif.bg", // Health insurance.
      "*.mvr.bg", // Identity, residence and police services.
      "*.registryagency.bg", // Business and property registers.
      "*.cadastre.bg", // Cadastre and land records.
      "*.az.government.bg", // Employment agency.
      "*.bgtoll.bg", // Road tolls and vignettes.
      "*.his.bg", // National health information system.
      // Romania: 10 core public-service sites.
      "*.ghiseul.ro", // Public payments.
      "*.anaf.ro", // Tax administration.
      "*.cnas.ro", // Health insurance.
      "*.cnpp.ro", // Public pensions.
      "*.e-guvernare.ro", // E-government services.
      "*.hub.mai.gov.ro", // Identity, passports and interior services.
      "*.dgpci.mai.gov.ro", // Driving licences and vehicle registration.
      "*.onrc.ro", // Trade register.
      "*.anofm.ro", // Employment agency.
      "*.portal.just.ro", // Court portal.
      // Poland: 10 core public-service sites.
      "gov.pl", // National public-service portal.
      "*.mobywatel.gov.pl", // Digital citizen services.
      "*.login.gov.pl", // Government identity gateway.
      "*.epuap.gov.pl", // Electronic administration.
      "*.zus.pl", // Social insurance and pensions.
      "*.podatki.gov.pl", // Tax services.
      "*.pacjent.gov.pl", // Patient portal.
      "*.nfz.gov.pl", // National health fund.
      "*.biznes.gov.pl", // Business services.
      "*.praca.gov.pl", // Employment services.
      // Germany: 10 core public-service sites.
      "*.verwaltung.bund.de", // Federal public-service portal.
      "*.id.bund.de", // BundID digital identity.
      "*.elster.de", // Online tax services.
      "*.arbeitsagentur.de", // Employment and benefits.
      "*.deutsche-rentenversicherung.de", // Pension insurance.
      "*.ausweisapp.bund.de", // Electronic identity.
      "*.bafoeg-digital.de", // Student funding.
      "*.familienportal.de", // Family benefits and services.
      "*.kba.de", // Driving and vehicle records.
      "*.gesund.bund.de", // National health portal.
      // Spain: 10 core public-service sites.
      "*.administracion.gob.es", // Public-service access portal.
      "*.clave.gob.es", // Digital identity.
      "*.agenciatributaria.gob.es", // Tax agency.
      "*.seg-social.es", // Social security.
      "*.sede.dgt.gob.es", // Driving and vehicle e-services.
      "*.sepe.es", // Employment and unemployment benefits.
      "*.sanidad.gob.es", // Health ministry.
      "*.mjusticia.gob.es", // Justice and certificates.
      "*.policia.es", // Identity and police services.
      "*.sedecatastro.gob.es", // Electronic cadastre.
      // United Kingdom: 10 core public-service sites.
      "gov.uk", // National public-service portal.
      "*.tax.service.gov.uk", // HMRC tax accounts.
      "*.nhs.uk", // National Health Service.
      "*.passport.service.gov.uk", // Passport applications.
      "*.vehicleenquiry.service.gov.uk", // DVLA vehicle enquiries.
      "*.check-mot.service.gov.uk", // Vehicle MOT history.
      "*.search-property-information.service.gov.uk", // HM Land Registry property information.
      "*.universal-credit.service.gov.uk", // Universal Credit.
      "*.slc.co.uk", // Student Loans Company.
      "*.electoralcommission.org.uk", // Voting information.
      // United States: 10 core public-service sites.
      "*.usa.gov", // National public-service portal.
      "*.irs.gov", // Federal taxes.
      "*.ssa.gov", // Social Security.
      "*.medicare.gov", // Medicare.
      "*.healthcare.gov", // Health insurance marketplace.
      "*.studentaid.gov", // Federal student aid.
      "*.travel.state.gov", // Passports and visas.
      "*.uscis.gov", // Immigration and citizenship.
      "*.login.gov", // Federal digital identity.
      "*.usps.com", // Postal services.
      // Japan: 10 core public-service sites.
      "*.e-gov.go.jp", // E-government services.
      "*.myna.go.jp", // Mynaportal citizen services.
      "*.nta.go.jp", // National taxes.
      "*.nenkin.go.jp", // Pension services.
      "*.mhlw.go.jp", // Health, labour and welfare.
      "*.moj.go.jp", // Justice and civil affairs.
      "*.mlit.go.jp", // Land, infrastructure and transport.
      "*.j-lis.go.jp", // Local-government identity systems.
      "*.gov-online.go.jp", // Government service guidance.
      "*.kojinbango-card.go.jp", // My Number Card services.
    ],
    tags: ["personal", "government", "services"],
    active: true,
    color: "#475569"
  },
  {
    id: "group-productivity",
    name: "Productivity Tools",
    domains: [
      "office.com", "microsoft.com", "docs.google.com", "sheets.google.com", "slides.google.com",
      "notion.so", "trello.com", "asana.com", "monday.com", "slack.com", "zoom.us",
      "webex.com", "microsoftteams.com"
    ],
    tags: ["work"],
    active: true,
    color: "#14B8A6"
  },
  {
    id: "group-property",
    name: "Property",
    domains: [
      // Ukraine. Limit OLX to property categories, including the Ukrainian URL prefix.
      "dom.ria.com", "lun.ua", "rieltor.ua", "flatfy.ua",
      "olx.ua/nedvizhimost", "olx.ua/uk/nedvizhimost",
      // Bulgaria.
      "imot.bg", "imoti.net", "homes.bg", "imoti.com", "address.bg", "home2u.bg",
      "olx.bg/nedvizhimi-imoti",
      // Romania.
      "imobiliare.ro", "storia.ro", "imoradar24.ro", "homezz.ro", "romimo.ro",
      "olx.ro/imobiliare",
      // Poland. Keep general classifieds limited to their property sections.
      "otodom.pl", "morizon.pl", "nieruchomosci-online.pl", "domiporta.pl",
      "gratka.pl/nieruchomosci", "olx.pl/nieruchomosci",
      // Germany.
      "immobilienscout24.de", "immowelt.de", "immonet.de", "wg-gesucht.de", "ohne-makler.net",
      // Spain.
      "idealista.com", "fotocasa.es", "habitaclia.com", "pisos.com", "yaencontre.com",
      // United Kingdom.
      "rightmove.co.uk", "zoopla.co.uk", "onthemarket.com", "openrent.co.uk", "spareroom.co.uk",
      // United States.
      "zillow.com", "realtor.com", "redfin.com", "trulia.com",
      "apartments.com", "homes.com", "hotpads.com", "rent.com",
      // Japan. Yahoo is restricted to its real-estate subdomain.
      "suumo.jp", "homes.co.jp", "athome.co.jp", "realestate.yahoo.co.jp",
      "chintai.net", "goodrooms.jp", "villagehouse.jp", "realestate.co.jp"
    ],
    tags: ["personal", "property", "rent", "buy"],
    active: true,
    color: "#0D9488"
  },
  {
    id: "group-shopping",
    name: "Shopping",
    domains: [
      // International marketplaces and other Amazon stores.
      "aliexpress.com", "temu.com", "etsy.com", "facebook.com/marketplace",
      "amazon.fr", "amazon.it", "amazon.nl",
      // Ukraine.
      "olx.ua", "rozetka.com.ua", "rozetka.ua", "prom.ua",
      "epicentrk.ua", "allo.ua", "comfy.ua", "foxtrot.com.ua", "moyo.ua", "shafa.ua",
      // Bulgaria.
      "olx.bg", "emag.bg", "alo.bg", "bazar.bg", "ozone.bg",
      "technopolis.bg", "technomarket.bg", "ardes.bg",
      // Romania.
      "olx.ro", "emag.ro", "altex.ro", "dedeman.ro",
      "pcgarage.ro", "notino.ro", "carturesti.ro", "okazii.ro",
      // Poland.
      "olx.pl", "allegro.pl", "amazon.pl", "allegrolokalnie.pl",
      "ceneo.pl", "empik.com", "mediaexpert.pl", "x-kom.pl", "morele.net",
      // Germany.
      "amazon.de", "ebay.de", "kleinanzeigen.de", "otto.de", "idealo.de",
      "kaufland.de", "mediamarkt.de", "saturn.de",
      // Spain.
      "amazon.es", "wallapop.com", "elcorteingles.es", "chollometro.com",
      "pccomponentes.com", "milanuncios.com",
      // United Kingdom.
      "amazon.co.uk", "ebay.co.uk", "argos.co.uk", "currys.co.uk", "johnlewis.com",
      // United States.
      "amazon.com", "ebay.com", "walmart.com", "target.com", "bestbuy.com",
      "costco.com", "samsclub.com", "homedepot.com", "lowes.com",
      "newegg.com", "bhphotovideo.com", "microcenter.com",
      "macys.com", "nordstrom.com", "kohls.com", "wayfair.com", "chewy.com",
      "offerup.com", "mercari.com",
      // Japan. List shopping subdomains explicitly to exclude news, mail and banking.
      "amazon.co.jp", "rakuten.co.jp", "item.rakuten.co.jp",
      "search.rakuten.co.jp", "books.rakuten.co.jp",
      "shopping.yahoo.co.jp", "auctions.yahoo.co.jp", "paypayfleamarket.yahoo.co.jp",
      "jp.mercari.com", "yodobashi.com", "biccamera.com", "kakaku.com", "zozo.jp"
    ],
    tags: ["personal", "shopping"],
    active: true,
    color: "#F97316"
  },
  {
    id: "group-travel",
    name: "Travel",
    domains: [
      "booking.com", "airbnb.com", "expedia.com", "kayak.com", "skyscanner.com",
      "tripadvisor.com", "hotels.com", "vrbo.com", "agoda.com", "hopper.com",
      "flights.google.com", "google.com/travel", "united.com", "delta.com",
      "americanairlines.com", "southwest.com", "ryanair.com", "easyjet.com"
    ],
    tags: ["personal", "travel"],
    active: true,
    color: "#F59E0B"
  }
];

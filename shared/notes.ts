/**
 * What was read about an event by hand. The rules in impact.ts only know a headline, so their texts are the same for
 * every event of a kind. A note says what this one changes, for whom, and what it could lead to. Without a note the
 * rule's text stands, and the site marks it as automatic.
 *
 * `what` holds facts, each from the sources listed. `why` and `watch` are an assessment, and the site says so.
 */
export type Sure = "authority" | "several" | "one" | "claim" | "measured";
export interface Note {
  /** First and last day of the reports it covers. */
  from: string;
  to: string;
  /** Matches the title of one of the story's reports. */
  match: RegExp;
  layer?: string;
  title: string;
  /** For the sentence on top of the brief: "a Russian drone crash in Poland". */
  short: string;
  what: string;
  why: string;
  watch: string;
  sure: Sure;
  /** Who confirmed it, or who claims it. */
  by: string;
  sources: { n: string; u: string }[];
  /** How grave it is, 0 to 100, when the rules in brief.ts cannot tell from a headline. */
  w?: number;
}
export const NOTES: Note[] = [
  {
    layer: "conflict-events", from: "2027-01-01", to: "2027-01-04", match: /\b(US|U\.S\.)\W+(and )?Israel\w*\b.*(strike|attack).*Iran/i, w: 95,
    title: "The United States and Israel go back to war with Iran", short: "a new American and Israeli attack on Iran",
    what: "The United States and Israel began large strikes on Iran in the night to 2 January. American officials name nuclear sites, missile and drone sites, command posts and radars as targets. Supreme Leader Mojtaba Khamenei was also a target, and it is not known whether he is alive. Iranian state television confirms that his adviser Saeed Jalili was killed. Iran has fired missiles at Israel, and Saudi Arabia says it stopped five ballistic missiles aimed at al-Kharj, where American troops are based.",
    why: "The US military calls it major combat operations, so this is not a single strike. Iran can answer against American bases, Gulf states and ships at Hormuz, and airspace is closed in several countries. It also uses up interceptors that Ukraine and Europe are waiting for.",
    watch: "whether Khamenei is alive and who leads Iran, attacks on ships and oil sites in the Gulf, American losses, and whether flights between Europe and Asia have to take other routes.",
    sure: "authority", by: "the United States, Israel and Iran. The number of dead is not known",
    sources: [{ n: "CBS News", u: "https://cbsnews.com/live-updates/us-airstrikes-iran-trump-tehran" }, { n: "Al Jazeera", u: "https://www.aljazeera.com/news/2027/1/1/explosions-heard-in-tehran-mashhad-and-other-iranian-cities" }, { n: "ABC News", u: "https://abcnews.com/International/live-updates/iran-live-updates-bulk-carrier-hit-projectile-strait/?id=139085063" }],
  },
  {
    layer: "conflict-events", from: "2026-12-29", to: "2026-12-29", match: /Sumy Oblast's energy infrastructure/i,
    title: "Russian strikes kill eight and hit power in nine Ukrainian regions", short: "strikes on the power supply in nine Ukrainian regions",
    what: "Ukrainian authorities count at least eight dead and 25 injured in the day up to 29 December. A strike on an energy site in the Sumy region killed and injured workers there. The energy ministry reports power cuts in nine regions. Russia launched 169 drones overnight, and Ukraine says it stopped 130 of them.",
    why: "Of the 169 drones, 129 were jet-powered, which leaves less time to stop them than the slower types with propellers. When energy workers are hit, repairs take longer too.",
    watch: "how fast power returns during the New Year truce, and whether the share of jet-powered drones stays this high.",
    sure: "authority", by: "Ukrainian authorities",
    sources: [{ n: "Kyiv Independent", u: "https://kyivindependent.com/russian-attacks-kill-at-least-8-injure-25-across-ukraine-over-past-day-as-strikes-hit-sumy-oblasts-energy-infrastructure/" }, { n: "Kyiv Post", u: "https://www.kyivpost.com/post/94190" }],
  },
  {
    layer: "conflict-events", from: "2026-12-27", to: "2026-12-29", match: /Yemen.*commander.*Taiz|Hamdi Shukri/i,
    title: "Yemeni general killed while leading the fight for Taiz", short: "the killing of a senior Yemeni general",
    what: "Yemen's government says that Major General Hamdi Shukri was killed while leading the battle to break the siege of Taiz. He commanded the Fourth Military Region. The Houthis say they killed him on 27 December in a precise operation, after tracking him with help from private sources.",
    why: "He is the highest-ranking Yemeni officer reported killed since the fighting resumed in July. His command also covered the Bab al-Mandeb strait, the way into the Red Sea, so a weaker front there can be felt by ships as well.",
    watch: "who takes over his command, whether the offensive at Taiz goes on, and new attacks near the strait.",
    sure: "authority", by: "Yemen's government. The Houthis claim the killing",
    sources: [{ n: "Al Jazeera", u: "https://www.aljazeera.com/news/2026/12/28/yemeni-army-commander-leading-troops-against-houthis-killed-in-taiz" }, { n: "SOFX", u: "https://www.sofx.com/yemeni-military-commander-leading-anti-houthi-operations-killed-in-taiz/" }],
  },
  {
    layer: "drone-incidents", from: "2026-12-23", to: "2026-12-23", match: /Finland|Pihtipudas/i,
    title: "Russian cruise missile shot down over Finland", short: "a Russian cruise missile shot down over Finland",
    what: "Finnish F/A-18 fighters shot down an object near Pihtipudas on 23 December, after 37 minutes in Finnish airspace. Finnish investigators confirm that it was a Russian Kh-101 cruise missile with explosives on board. According to Finland's president, Putin said in a call on 28 December that it came in because of a technical malfunction.",
    why: "Russia admits that the missile was its own, which is rare. Even if it was a malfunction, an armed cruise missile flew about 280 km before it was stopped. It puts pressure on every country around the Baltic to find and stop low-flying targets sooner.",
    watch: "what the electronics say about where the missile was meant to go, whether that fits the Russian explanation, and whether NATO moves more air defence to the north.",
    sure: "authority", by: "Finland's air force",
    sources: [{ n: "Euronews", u: "https://www.euronews.com/2026/12/28/putin-blames-finland-missile-incursion-on-technical-malfunction-finnish-president-says" }, { n: "The Moscow Times", u: "https://www.themoscowtimes.com/2026/12/28/finland-confirms-downed-object-was-russian-cruise-missile-briefs-ukraine-a812625" }, { n: "Kipinä", u: "https://kipina.tech/sparks/pihtipudas-ilmapuolustus/" }, { n: "The Aviationist", u: "https://theaviationist.com/2026/12/25/finland-shot-down-russian-kh-101/" }],
  },
  {
    layer: "drone-incidents", from: "2026-12-26", to: "2026-12-26", match: /Hrubiesz/i,
    title: "Russian drone crashed near Hrubieszów, Poland", short: "a Russian drone crash in Poland",
    what: "A Russian drone flew about 20 km into Poland on the evening of 26 December and crashed in a field south of Hrubieszów. It was in Polish airspace for about two and a half minutes. The armed forces say it was most likely a Geran-5. Prosecutors have found traces which suggest that explosives went off. Nobody was hurt.",
    why: "Two and a half minutes leave almost no time to find, identify and stop a small drone near the border. Poland's defence minister says that Ukrainian jamming threw it off course, so it was probably not meant for Poland. If it carried explosives, it was still a danger to people on the ground.",
    watch: "what the laboratory says about the explosives, and whether more drones cross during the next attacks on western Ukraine.",
    sure: "authority", by: "Polish officials",
    sources: [{ n: "Euronews", u: "https://www.euronews.com/2026/12/27/prosecutors-release-new-details-after-suspected-russian-drone-crashes-in-poland" }, { n: "European Pravda, on Yahoo", u: "https://www.yahoo.com/news/world/articles/poland-reveals-initial-findings-investigation-093000569.html" }, { n: "GSC Europe", u: "https://www.gscentre.eu/post/flashpoint-hrubieszow-russian-drone-2026-12-26" }],
  },
  {
    layer: "conflict-events", from: "2026-12-25", to: "2027-01-02", match: /Kyiv.*(missile|truce|ceasefire|energy)|missiles at Kyiv/i,
    title: "New Year truce in Ukraine ends, with missile alerts within minutes", short: "the end of the New Year truce in Ukraine",
    what: "The 48-hour truce ran out at 23:01 Kyiv time on 1 January. Ukraine reported a ballistic missile over the Chernihiv region as it ended, and later drones and guided bombs in the east and towards Kyiv. Ukraine says that six civilians were killed on the last day of the truce. Each side accuses the other of thousands of violations. Before the truce, Russia had struck the power supply with about 55 missiles and 350 drones.",
    why: "The truce stopped the long-range strikes, but not the fighting at the front. That gave two days for repairs to the power supply, and it is now a target again. The war in Iran may also draw attention and air defence missiles away from Ukraine.",
    watch: "a new large strike on the power supply in the coming nights, and whether the third holiday truce, around 7 January, still goes ahead.",
    sure: "several", by: "several outlets. The numbers come from each side and could not be checked",
    sources: [{ n: "The Defense Post", u: "https://thedefensepost.com/2027/01/01/ukraine-reports-ballistic-missile-drones-as-new-year-truce-with-russia-expires/" }, { n: "Kyiv Independent", u: "https://kyivindependent.com/moscow-violates-new-year-ceasefire-over-5-000-times-as-russian-attacks-kill-at-least-6-injure-15-across-ukraine-over-past-day/" }, { n: "AnewZ", u: "https://anewz.tv/world/world-news/28661/ukraine-and-russia-begin-48-hour-new-year-ceasefire/news" }],
  },
  {
    layer: "conflict-events", from: "2026-12-30", to: "2026-12-30", match: /attack on Kursk Oblast killed/i,
    title: "Russia says a Ukrainian drone attack killed 21 in Lgov", short: "an attack that Russia says killed 21 in Lgov",
    what: "The governor of Russia's Kursk region says that Ukrainian drones struck the town of Lgov on 30 December. Russia first reported 18 dead and 40 injured, and now 21 dead. He says that a grocery store, a bus station and police buildings were hit. The Kyiv Independent could not verify it, and Ukraine had not commented when the reports were written.",
    why: "It came hours before the New Year truce, and Russia's foreign ministry says that Kyiv wanted to undermine it. That gives Moscow an argument if the truce breaks down.",
    watch: "what Ukraine says about the target, and whether Russia uses the attack as a reason to end the truce.",
    sure: "claim", by: "the governor of the Kursk region",
    sources: [{ n: "Kyiv Independent", u: "https://kyivindependent.com/russian-governor-claims-ukrainian-attack-on-kursk-oblast-killed-18-injured-40/" }, { n: "AFP, in Taipei Times", u: "https://www.taipeitimes.com/News/front/archives/2027/01/01/2003870428" }, { n: "Yahoo News UK", u: "https://uk.news.yahoo.com/ukraine-russia-war-latest-ceasefire-041812376.html" }],
  },
  {
    layer: "conflict-events", from: "2026-12-26", to: "2027-01-02", match: /tankers?.*(mine|Hormuz)|Hormuz.*(tanker|mine)/i,
    title: "Tankers hit at Hormuz in the days before the new strikes on Iran", short: "attacks on tankers in the Strait of Hormuz",
    what: "The British maritime agency UKMTO reports tankers hit by unknown projectiles near the strait on 28, 29 and 31 December. Iran's military said on 31 December that nine tankers caught fire after hitting mines. Reuters could not verify it, and the US military has disputed such claims before. Brent oil closed at about 90 dollars a barrel that day, up 7 percent.",
    why: "The strait is the only way by sea out of the Persian Gulf. Now that the United States and Israel are striking Iran again, ships there are among the easiest targets for an answer.",
    watch: "new warnings from UKMTO, whether ships stop sailing through the strait, and the oil price when markets open on Monday.",
    sure: "authority", by: "UKMTO, for the hits. Who fired is not known, and the nine fires and the mines are Iran's claim",
    sources: [{ n: "Reuters, in Business Standard", u: "https://www.business-standard.com/world-news/iran-says-it-is-ready-for-renewed-war-as-trump-weighs-resuming-strikes-127010100115_1.html" }, { n: "Iran International", u: "https://www.iranintl.com/en/202701029854" }, { n: "Middle East Eye, 28 December", u: "https://www.middleeasteye.net/live-blog/live-blog-update/tanker-catches-fire-after-projectile-strike-strait-hormuz" }, { n: "Middle East Eye, 29 December", u: "https://www.middleeasteye.net/live-blog/live-blog-update/tanker-hit-projectile-strait-hormuz-ukmto-says" }],
  },
  {
    layer: "conflict-events", from: "2026-12-26", to: "2026-12-27", match: /Hezbollah.*(chief|commander)/i,
    title: "Israel kills Hezbollah's military chief near Beirut", short: "the killing of Hezbollah's military chief",
    what: "An Israeli strike hit an apartment building south of Beirut on the night of 26 December and killed Hezbollah's military chief, known as Abu Issa. Lebanon's health ministry counts three dead. Israel then struck the Bekaa Valley as well.",
    why: "The June ceasefire framework is now at risk. Hezbollah has lost the man who led its forces and says that all options are open. If it answers with rockets or drones, the fighting can spread along the whole border while the crisis with Iran is still going on.",
    watch: "whether Hezbollah fires back, new evacuation orders in Lebanon, and what Iran does.",
    sure: "authority", by: "both Hezbollah and Israel",
    sources: [{ n: "Gulf News", u: "https://gulfnews.com/world/mena/middle-east-conflict-iraq-on-alert-over-iran-backed-militia-threats-as-israel-targets-hezbollah-chief-in-lebanon-1.500797100" }, { n: "HNGN", u: "https://www.hngn.com/articles/274250/20261227/hezbollah-confirms-military-chief-killed-israel-strikes-bekaa.htm" }],
  },
  {
    layer: "conflict-events", from: "2026-12-26", to: "2026-12-27", match: /Israel.*Gaza|Gaza.*(Israel|Hamas)/i,
    title: "Israel kills head of Hamas's West Bank branch in Gaza", short: "the killing of a senior Hamas official in Gaza",
    what: "An Israeli strike in Gaza City on 26 December killed Shakeeb Owewi, whom Israel calls the head of the West Bank branch of Hamas's military wing. Hamas confirms his death. Emergency workers count 11 dead in Gaza that day, among them a child.",
    why: "It is the second killing of a senior Hamas figure in three weeks, after the head of its armed wing on 6 December. The ceasefire of October 2025 exists mostly on paper: AFP counts at least 1,793 Palestinians killed by Israeli forces since it began. The strike came on the same day as the one on Hezbollah's military chief, so Israel is putting pressure on both groups at once.",
    watch: "whether Hamas answers with attacks, also in the West Bank, and whether the United States steps in to save the ceasefire.",
    sure: "authority", by: "both Hamas and Israel. The count of the dead comes from emergency workers in Gaza",
    sources: [{ n: "AFP, in Al-Monitor", u: "https://www.al-monitor.com/originals/2026/12/israeli-forces-kill-11-gaza-including-top-hamas-official" }, { n: "Middle East Eye", u: "https://www.middleeasteye.net/live-blog/live-blog-update/israel-kills-freed-palestinian-prisoner-gaza-strike-reports-say" }],
  },
  {
    layer: "conflict-events", from: "2026-12-26", to: "2026-12-28", match: /Houthi.*Riyadh|Riyadh.*Houthi/i,
    title: "Debris from a Houthi missile kills two in Riyadh", short: "a deadly Houthi missile attack on Riyadh",
    what: "Debris from a cruise missile that was shot down fell on Riyadh on 26 December. Saudi civil defence counts two dead and 24 injured. The Houthis say that they aimed at the city's power supply, in return for Saudi strikes on power plants in Yemen.",
    why: "The missile was stopped and still killed people: over a big city, a hit by air defence does not end the danger. Residents did not get the usual warning on their phones. Both sides now attack each other's power supply, which makes the war harder to contain.",
    watch: "new attacks on power plants, why the warning failed, and how hard Saudi Arabia strikes back in Yemen.",
    sure: "authority", by: "Saudi civil defence",
    sources: [{ n: "AFP, in Al-Monitor", u: "https://www.al-monitor.com/originals/2026/12/houthi-missile-debris-kills-2-saudi-capital" }, { n: "AFP, in Taipei Times", u: "https://www.taipeitimes.com/News/world/archives/2026/12/28/2003870217" }],
  },
  {
    layer: "merchant-ship-attacks", from: "2026-12-18", to: "2026-12-18", match: /Oris Sofi|GMA Sultan|Queen B/i,
    title: "Drones hit three merchant ships off Romania", short: "drone attacks on ships off Romania",
    what: "Drones struck three merchant ships near Sulina on 18 December, in two waves. The captain of the tanker Oris Sofi is missing. Romanian F-16s shot down one drone in Romanian airspace. Romania's president says there is no doubt that the drones were Russian.",
    why: "This happened at the door of an EU and NATO country, on the route to Ukraine's Danube ports. It moves the risk from Ukrainian harbours to ships in or near Romanian waters, and to the people who have to rescue them.",
    watch: "whether ships get escorts or a new route, and what insurers charge for the Danube.",
    sure: "authority", by: "Romania's president and defence ministry",
    sources: [{ n: "Euronews", u: "https://www.euronews.com/2026/12/19/captain-missing-after-drones-strike-three-merchant-ships-in-black-sea" }],
  },
  {
    layer: "major-cyber-attacks", from: "2026-12-17", to: "2026-12-17", match: /Orlen/i,
    title: "Cyber attack on Orlen halts gas trading in Poland", short: "a cyber attack on Poland's largest energy company",
    what: "Orlen stopped gas trading on the Polish power exchange and cut its Płock refinery off from the group's central IT. All 30 of its petrol stations in Lithuania closed as a precaution. Refineries kept running. Poland's digital minister confirmed the attack. Nobody has confirmed who was behind it.",
    why: "One attack on one company was felt in three countries within a day. Production was saved because the refinery could run on its own, which shows the value of keeping plant systems apart from office systems.",
    watch: "who Poland names as the attacker, and when gas trading and card payments are back to normal.",
    sure: "authority", by: "Orlen and Poland's digital minister",
    sources: [{ n: "Euronews", u: "https://www.euronews.com/2026/12/18/cyberattack-on-polish-oil-giant-orlen-disrupts-operations-in-three-european-countries" }],
  },
];

/** Reports that turned out to be smaller than the rules in impact.ts make them. They stay on the map, below high impact. */
export const SMALLER: { layer: string; day: string; match: RegExp; why: string; watch: string }[] = [
  {
    // https://kyivindependent.com/moscow-violates-new-year-ceasefire-over-5-000-times-as-russian-attacks-kill-at-least-6-injure-15-across-ukraine-over-past-day/
    layer: "conflict-events", day: "2027-01-01", match: /16-year-old son of Ukrainian soldier/i,
    why: "One of six civilians whom Ukraine reports killed on the last day of the New Year truce. The truce stopped the long-range strikes, but not the drones near the front.",
    watch: "whether the next truce, around 7 January, covers drones near the front better.",
  },
  {
    // https://www.ukrinform.net/rubric-ato/4200330-energy-facility-in-kharkiv-damaged-in-drone-attack.html
    layer: "conflict-events", day: "2026-12-30", match: /Energy facility in Kharkiv damaged/i,
    why: "One of many strikes on Ukraine's power supply on the day before the New Year truce. The mayor says that the damage was still being assessed.",
    watch: "how long the emergency power cuts in Kharkiv last.",
  },
  {
    // https://www.volksstimme.de/panorama/drohne-sorgt-fur-sperrung-am-flughafen-leipzig-halle-4380553
    layer: "drone-incidents", day: "2026-12-27", match: /Schkeuditz/i,
    why: "A man flew a drone without permission near Leipzig/Halle airport, and one runway was closed for about half an hour. Police have found the pilot, aged 31, and say that flights were not in danger.",
    watch: "nothing more is expected from this case.",
  },
];

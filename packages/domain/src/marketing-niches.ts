import type { MarketingChannel } from './marketing';
import type { StatementKind } from './marketing-content';
import type { Furnishing, ListingType, PropertyType } from './property';

/**
 * Audience groups we may market to. Everything in this file is a starting ASSUMPTION written to be tested, not market
 * research. The app shows it as “Research hypothesis” until staff attach evidence. It holds no market figures.
 */
export const NICHE_GROUPS = { RENTALS: 'Residential rentals', SALES: 'Residential sales', INVESTMENT: 'Property investment', COMMERCIAL: 'Commercial property', PARTNERS: 'Owners and partners' } as const;
export type NicheGroup = keyof typeof NICHE_GROUPS;

export const NICHE_FIELDS = { needs: 'What they need', interests: 'Property they look for', locations: 'Locations', questions: 'Questions they search or ask', pains: 'Problems they face', considerations: 'What decides it', objections: 'Reasons they hold back', topics: 'Content they would value', channels: 'Where to reach them', journey: 'Path to becoming a customer', cta: 'Best next step to offer' } as const;
export type NicheField = keyof typeof NICHE_FIELDS;
export const NICHE_FIELD_KEYS = Object.keys(NICHE_FIELDS) as NicheField[];

interface Definition {
  group: NicheGroup;
  name: string;
  audience: string;
  /** Listings and saved searches that suit this group. Absent where our records cannot tell. */
  match?: { listing: ListingType; types?: PropertyType[]; minBeds?: number; maxBeds?: number; furnishing?: Furnishing };
  channels: MarketingChannel[];
  hypotheses: Record<Exclude<NicheField, 'channels'>, string[]>;
}
type Text = [needs: string, interests: string, locations: string, questions: string[], pains: string, considerations: string, objections: string, topics: string[], journey: string, cta: string];
const h = ([needs, interests, locations, questions, pains, considerations, objections, topics, journey, cta]: Text): Definition['hypotheses'] => ({ needs: [needs], interests: [interests], locations: [locations], questions, pains: [pains], considerations: [considerations], objections: [objections], topics, journey: [journey], cta: [cta] });

const HOMES: PropertyType[] = ['APARTMENT', 'HOUSE', 'TOWNHOUSE', 'VILLA', 'MAISONETTE', 'BUNGALOW'];
export const NICHES = {
  STUDENTS: {
    group: 'RENTALS', name: 'Students', audience: 'People renting near a college or university, often for the first time and often with a parent paying.', match: { listing: 'RENT', types: ['BEDSITTER', 'STUDIO'] }, channels: ['TIKTOK', 'INSTAGRAM', 'WHATSAPP'],
    hypotheses: h(['A safe, affordable room within easy reach of campus.', 'Bedsitters, studios and shared apartments.', 'Areas on direct matatu routes to campus, such as Parklands and Kasarani.', ['How do I rent my first bedsitter in Nairobi?', 'What should I pay before I move in?', 'How do I avoid fake rental agents?'], 'Paying for a viewing or a deposit and losing the money.', 'Total monthly cost including water, power and transport.', 'Worry about being cheated by someone they have never met.', ['First-rental checklist', 'What to ask at a viewing', 'Sharing a home fairly'], 'Sees a short video, saves a search, asks a parent, books a viewing.', 'Save a search for bedsitters and studios'])
  },
  YOUNG_PROFESSIONALS: {
    group: 'RENTALS', name: 'Young professionals', audience: 'Working people renting alone or with a partner who want a shorter commute.', match: { listing: 'RENT', types: ['APARTMENT', 'STUDIO'], maxBeds: 2 }, channels: ['INSTAGRAM', 'TIKTOK', 'LINKEDIN'],
    hypotheses: h(['A well-kept home close to work, with reliable water and internet.', 'Studios and one or two-bedroom apartments.', 'Kilimani, Westlands, Kileleshwa and Ruaka.', ['Which Nairobi area suits my commute?', 'What is a service charge?', 'Can I negotiate rent?'], 'Listings that are already taken, or look nothing like the photos.', 'Commute time, security, water supply and total monthly cost.', 'Not wanting to spend weekends on wasted viewings.', ['Neighbourhood comparisons', 'True monthly cost of a home', 'Viewing checklists'], 'Compares areas, saves homes, asks two or three questions, views at the weekend.', 'Browse homes to rent'])
  },
  FAMILIES_RENTING: {
    group: 'RENTALS', name: 'Families renting', audience: 'Households with children who need space, schools and a stable landlord.', match: { listing: 'RENT', types: HOMES, minBeds: 3 }, channels: ['FACEBOOK', 'WHATSAPP', 'SEO'],
    hypotheses: h(['Enough bedrooms, outdoor space and a safe street, near school.', 'Three-bedroom and larger apartments, maisonettes and townhouses.', 'Kileleshwa, Lavington, Lang’ata and Ruaka.', ['Which areas are good for families in Nairobi?', 'When should we move so school is not disrupted?', 'What should be in a tenancy agreement?'], 'Moving in term time, and rent rising soon after moving in.', 'School distance, safety, water storage and length of lease.', 'The cost and upset of moving a whole household.', ['Moving with children', 'Reading a tenancy agreement', 'Family-friendly area guides'], 'Plans months ahead, reads guides, views with a partner, agrees terms in writing.', 'Save a family home search'])
  },
  CORPORATE_TENANTS: {
    group: 'RENTALS', name: 'Corporate tenants', audience: 'Employers, embassies and organisations housing staff.', match: { listing: 'RENT', types: HOMES, furnishing: 'FURNISHED' }, channels: ['LINKEDIN', 'EMAIL'],
    hypotheses: h(['Homes that are ready on time, with clear invoices and one contact.', 'Furnished and serviced apartments, and secure family houses.', 'Riverside, Westlands, Runda and Karen.', ['How do we house relocating staff in Nairobi?', 'Who handles repairs during a lease?'], 'Chasing several agents for documents and viewings.', 'Security, response time and paperwork.', 'Doubt that a listing site can handle a company’s process.', ['Relocation checklist for HR teams', 'What to agree before a company lease'], 'HR sends a brief, gets a shortlist, a colleague views, the company signs.', 'Send us your staff housing brief'])
  },
  SHORT_STAY: {
    group: 'RENTALS', name: 'Short-stay renters', audience: 'People who need a furnished home for weeks or a few months.', match: { listing: 'RENT', types: ['APARTMENT', 'STUDIO'], furnishing: 'FURNISHED' }, channels: ['INSTAGRAM', 'FACEBOOK', 'SEO'],
    hypotheses: h(['A furnished home with internet that they can move into quickly.', 'Furnished studios and apartments.', 'Westlands, Kilimani and Riverside.', ['Where can I rent a furnished apartment by the month in Nairobi?', 'What is included in the rent?'], 'Unclear bills and deposits.', 'What the price includes, and how flexible the dates are.', 'Fear that the home will not match the photos.', ['What “furnished” should include', 'Questions to ask before a short let'], 'Searches with dates in mind, enquires on several homes, decides fast.', 'Browse furnished homes'])
  },
  LONG_TERM_TENANTS: {
    group: 'RENTALS', name: 'Settled long-term tenants', audience: 'Tenants who want to stay for years and are choosing carefully.', match: { listing: 'RENT', types: HOMES }, channels: ['FACEBOOK', 'SEO', 'EMAIL'],
    hypotheses: h(['A fair landlord, predictable rent and quick repairs.', 'Unfurnished apartments, maisonettes and houses.', 'Parklands, Kileleshwa, Embakasi and Ruaka.', ['How much notice should a landlord give?', 'Who pays for repairs?', 'How do I get my deposit back?'], 'Losing a deposit, or repairs that never happen.', 'The landlord’s reputation, lease terms and building upkeep.', 'Moving feels riskier than staying put.', ['Moving-in condition reports', 'Deposits explained', 'Talking to a landlord about repairs'], 'Watches for months, moves when the right home and terms appear.', 'Set up an alert for your area'])
  },
  FIRST_TIME_BUYERS: {
    group: 'SALES', name: 'First-time buyers', audience: 'People buying their first home, usually with savings and a loan.', match: { listing: 'SALE', types: ['APARTMENT', 'TOWNHOUSE', 'MAISONETTE'], maxBeds: 3 }, channels: ['INSTAGRAM', 'YOUTUBE', 'SEO'],
    hypotheses: h(['To understand each step and the full cost before committing.', 'Two and three-bedroom apartments and starter townhouses.', 'Kilimani, Kasarani, Ruaka and Embakasi.', ['What does it cost to buy a home in Kenya besides the price?', 'What is a title search?', 'Do I need an advocate?'], 'Costs that appear late, and fear of buying from the wrong person.', 'Monthly repayment, legal checks and resale.', '“I am not ready” and “I do not know who to trust”.', ['Buying step by step', 'Costs beyond the price', 'Questions for your advocate'], 'Learns for months, compares, speaks to a lender and an advocate, then views.', 'Read the buyer’s guide'])
  },
  GROWING_FAMILIES: {
    group: 'SALES', name: 'Growing families buying', audience: 'Owners or tenants who need a bigger home of their own.', match: { listing: 'SALE', types: HOMES, minBeds: 3 }, channels: ['FACEBOOK', 'YOUTUBE', 'SEO'],
    hypotheses: h(['More rooms, a safe place to play, and a school run that works.', 'Townhouses, maisonettes and houses with three or more bedrooms.', 'Lavington, Lang’ata, Karen and Ruaka.', ['Apartment or townhouse for a family?', 'How do I sell and buy at the same time?'], 'Timing the move around school and a sale.', 'Space, schools, estate management and running costs.', 'Leaving a neighbourhood they know.', ['Comparing estates', 'Moving-up checklist', 'Estate management questions'], 'Shortlists areas first, views several homes, returns with family.', 'Browse family homes for sale'])
  },
  ESTABLISHED_BUYERS: {
    group: 'SALES', name: 'Established buyers', audience: 'People who have bought before and know what they want.', match: { listing: 'SALE', types: HOMES }, channels: ['LINKEDIN', 'EMAIL', 'SEO'],
    hypotheses: h(['Accurate details and a quick answer.', 'Larger apartments and standalone houses.', 'Kileleshwa, Lavington and Karen.', ['Which homes are really available now?', 'What documents can I see before viewing?'], 'Time wasted on stale listings.', 'Build quality, documents and location.', 'Little patience for sales talk.', ['How we check listing details', 'Documents to ask for'], 'Sends a precise brief, views few homes, negotiates through an advocate.', 'Tell us what you are looking for'])
  },
  PREMIUM_BUYERS: {
    group: 'SALES', name: 'Premium buyers', audience: 'Buyers of high-value homes who expect privacy and preparation.', match: { listing: 'SALE', types: ['HOUSE', 'VILLA', 'TOWNHOUSE'], minBeds: 4 }, channels: ['INSTAGRAM', 'LINKEDIN', 'YOUTUBE'],
    hypotheses: h(['Discretion, good photography and a well-informed agent.', 'Large houses and villas on their own compound.', 'Karen, Runda and Lavington.', ['Which areas offer half-acre plots?', 'Can I view privately?'], 'Being passed between agents, and publicity they did not ask for.', 'Privacy, land size, security and design.', 'Concern that their interest will become known.', ['Architecture and gardens', 'Living in Karen and Runda'], 'Comes by referral or search, asks for a private viewing.', 'Request a private viewing'])
  },
  LAND_BUYERS: {
    group: 'SALES', name: 'Land buyers', audience: 'People buying a plot to build their own home.', match: { listing: 'SALE', types: ['LAND'] }, channels: ['FACEBOOK', 'YOUTUBE', 'SEO'],
    hypotheses: h(['Confidence that the plot exists, is for sale, and can be built on.', 'Serviced residential plots.', 'Ruaka and other parts of Kiambu County.', ['How do I check a plot before I buy?', 'What is a land search?', 'What does a surveyor do?'], 'Double sales, boundary disputes and missing access roads.', 'Documents, access, water, power and permitted use.', 'Stories of people losing money.', ['Site visit checklist', 'Who to involve: advocate, surveyor, county', 'Beacons and boundaries'], 'Researches, visits the site, orders a search, then negotiates.', 'Read the land checklist'])
  },
  RENTAL_INVESTORS: {
    group: 'INVESTMENT', name: 'Rental-income investors', audience: 'People buying homes to let.', match: { listing: 'SALE', types: ['APARTMENT', 'STUDIO', 'BEDSITTER'] }, channels: ['LINKEDIN', 'YOUTUBE', 'EMAIL'],
    hypotheses: h(['A realistic view of costs, empty months and tenants.', 'Studios and one or two-bedroom apartments that are easy to let.', 'Kilimani, Westlands, Kasarani and Ruaka.', ['What costs come out of rent?', 'How is rental income taxed?', 'Should I use a property manager?'], 'Sales pitches that leave out costs.', 'Net income after costs, demand and management.', 'Doubt about finding good tenants.', ['Costs that reduce rent', 'Choosing a property manager', 'Planning for empty months'], 'Models the numbers, compares buildings, checks demand, then buys.', 'Browse apartments for sale'])
  },
  DIASPORA_INVESTORS: {
    group: 'INVESTMENT', name: 'Kenyans abroad', audience: 'Kenyans living abroad who are buying or managing property at home.', match: { listing: 'SALE' }, channels: ['FACEBOOK', 'YOUTUBE', 'WHATSAPP'],
    hypotheses: h(['Someone accountable on the ground, and proof at every step.', 'Apartments, plots and family homes.', 'Nairobi and Kiambu neighbourhoods near family.', ['How can I buy safely in Kenya from abroad?', 'Should I give a relative power of attorney?', 'How do I view a home by video?'], 'Money sent to relatives or agents that did not reach the property.', 'Independent checks, traceable payments and clear documents.', 'Distance, and past bad experiences.', ['Buying from abroad, step by step', 'Live video viewings', 'Choosing your own advocate'], 'Follows for months, joins a call, views by video, appoints an advocate.', 'Ask for a video viewing'])
  },
  LAND_INVESTORS: {
    group: 'INVESTMENT', name: 'Land investors', audience: 'People who buy land to hold or develop later.', match: { listing: 'SALE', types: ['LAND'] }, channels: ['FACEBOOK', 'LINKEDIN'],
    hypotheses: h(['Clear documents and an honest view of the area’s plans.', 'Larger plots along growing roads.', 'Kiambu County and the edge of Nairobi.', ['How do I check planning use?', 'What does it cost to hold land?'], 'Land that cannot be used as promised.', 'Zoning, access and holding costs.', 'Uncertainty about what will be built nearby.', ['Planning and zoning basics', 'The cost of holding land'], 'Tracks an area, checks documents, buys when satisfied.', 'Ask about land in your area'])
  },
  DEVELOPER_INVESTORS: {
    group: 'INVESTMENT', name: 'People investing in developments', audience: 'Investors who fund or partner on building projects.', channels: ['LINKEDIN', 'EMAIL'],
    hypotheses: h(['Good sites and honest information on demand.', 'Development land and joint ventures.', 'Westlands, Kilimani and Ruaka.', ['How are joint ventures with landowners set up?', 'What do buyers in this area ask for?'], 'Unreliable demand information.', 'Site, approvals, partner record and exit.', 'Risk of delay.', ['What searches tell us about demand', 'Joint venture questions'], 'Meets through introductions, reviews documents, takes advice.', 'Talk to our partnerships team'])
  },
  INVESTMENT_BUSINESSES: {
    group: 'INVESTMENT', name: 'Investment groups and businesses', audience: 'Chamas, saccos and companies buying property together.', match: { listing: 'SALE' }, channels: ['FACEBOOK', 'LINKEDIN', 'WHATSAPP'],
    hypotheses: h(['A process every member can see and agree to.', 'Plots, small apartment blocks and rental units.', 'Kasarani, Ruaka and Kiambu County.', ['Can a chama own property?', 'Who should sign for a group?'], 'Disagreement among members, and unclear records.', 'Ownership structure, records and exit rules.', 'Fear of disputes later.', ['Questions for a group to settle before buying', 'Keeping shared records'], 'Discusses for weeks, sends a committee to view, votes.', 'Share a home with your group'])
  },
  OFFICE_TENANTS: {
    group: 'COMMERCIAL', name: 'Office tenants', audience: 'Growing teams looking for a place to work.', match: { listing: 'RENT', types: ['OFFICE'] }, channels: ['LINKEDIN', 'SEO'],
    hypotheses: h(['Usable space, parking and reliable power and internet.', 'Small and mid-size offices.', 'Westlands, Kilimani and Riverside.', ['How much office space do we need?', 'What does a service charge cover?'], 'Hidden fit-out and service costs.', 'Total cost, location for staff and lease flexibility.', 'Fear of being locked into the wrong space.', ['Space planning', 'Reading a commercial lease'], 'Office manager shortlists, a director views, an advocate reviews the lease.', 'Browse offices to rent'])
  },
  RETAIL_TENANTS: {
    group: 'COMMERCIAL', name: 'Shop and restaurant tenants', audience: 'Businesses that depend on people walking or driving past.', match: { listing: 'RENT', types: ['COMMERCIAL'] }, channels: ['FACEBOOK', 'INSTAGRAM'],
    hypotheses: h(['Visible space with the right permits possible.', 'Ground-floor shops and restaurant units.', 'Westlands, Parklands and Ruaka.', ['What should I check before renting a shop?', 'What is goodwill?'], 'Paying large sums before trading starts.', 'Footfall, access, permits and rent terms.', 'Not knowing if the spot will work.', ['Testing a location before signing', 'Shop lease questions'], 'Watches a street, asks neighbours, views, negotiates.', 'Tell us the space you need'])
  },
  COMMERCIAL_LANDLORDS: {
    group: 'COMMERCIAL', name: 'Commercial landlords', audience: 'Owners of offices, shops and mixed-use buildings.', channels: ['LINKEDIN', 'EMAIL'],
    hypotheses: h(['Reliable tenants and fewer empty months.', 'Offices and shops they already own.', 'Westlands, Kilimani and Parklands.', ['How do I let an empty office?', 'How should I present my building?'], 'Long empty periods and unqualified enquiries.', 'Tenant quality and speed.', 'Already work with an agent.', ['Preparing an office for viewings', 'What tenants ask about first'], 'Has a vacancy, compares agents, tries one unit.', 'List your commercial space'])
  },
  INDUSTRIAL: {
    group: 'COMMERCIAL', name: 'Warehouse and industrial users', audience: 'Logistics, trade and light manufacturing businesses.', match: { listing: 'RENT', types: ['COMMERCIAL'] }, channels: ['LINKEDIN', 'SEO'],
    hypotheses: h(['Truck access, floor loading, height and power.', 'Warehouses and godowns.', 'Embakasi and the wider airport area.', ['What should I check in a warehouse?', 'Is there three-phase power?'], 'Listings that leave out technical details.', 'Access, power, height and security.', 'Doubt that a homes site covers warehouses.', ['Warehouse viewing checklist'], 'Sends a technical brief, visits with an operations lead.', 'Send your warehouse brief'])
  },
  COMMERCIAL_INVESTORS: {
    group: 'COMMERCIAL', name: 'Commercial property investors', audience: 'People buying offices, shops or blocks for income.', match: { listing: 'SALE', types: ['COMMERCIAL', 'OFFICE'] }, channels: ['LINKEDIN', 'EMAIL'],
    hypotheses: h(['Lease details and true running costs.', 'Let offices, shops and small blocks.', 'Westlands, Kilimani and Parklands.', ['What should I ask about existing leases?', 'What costs does an owner carry?'], 'Missing lease records.', 'Tenant strength, lease length and upkeep.', 'Slow, unclear information.', ['Reviewing leases before buying', 'Building condition surveys'], 'Requests documents first, views second, takes advice.', 'Ask for commercial listings'])
  },
  LANDLORDS: {
    group: 'PARTNERS', name: 'Residential landlords', audience: 'Owners with one or several homes to let.', channels: ['FACEBOOK', 'LINKEDIN', 'WHATSAPP'],
    hypotheses: h(['Good tenants, fewer empty weeks and less hassle.', 'Homes they already own.', 'All areas we serve.', ['How do I find good tenants?', 'What tax applies to rent?', 'How should I photograph my home?'], 'Late rent, damage and wasted viewings.', 'Tenant quality, cost and control.', 'Worry about giving an agent too much control.', ['Preparing a home to let', 'Fair tenant checks', 'Rental income tax basics'], 'Has a vacancy, asks friends, tries an agent, stays if it goes well.', 'List your property'])
  },
  SELLERS: {
    group: 'PARTNERS', name: 'Home sellers', audience: 'Owners who want to sell a home or plot.', channels: ['FACEBOOK', 'SEO', 'EMAIL'],
    hypotheses: h(['A realistic price, serious buyers and a clear process.', 'Homes and plots they already own.', 'All areas we serve.', ['How do I sell a house in Nairobi?', 'What documents do I need to sell?', 'How should I set a price?'], 'Unserious viewers, and sales that collapse over documents.', 'Price, time and trust in the agent.', 'Dislike of commission, or a bad past experience.', ['Getting documents ready', 'Preparing for viewings', 'Setting an asking price'], 'Thinks about it for months, asks for a valuation, lists.', 'Offer us your property'])
  },
  DEVELOPERS: {
    group: 'PARTNERS', name: 'Property developers', audience: 'Companies with new homes to sell or let.', channels: ['LINKEDIN', 'EMAIL'],
    hypotheses: h(['Qualified enquiries, and reports they can trust.', 'New apartments and estates.', 'Kilimani, Westlands and Ruaka.', ['How can we track where buyers come from?', 'What do buyers ask before booking?'], 'Paying for leads that go nowhere.', 'Lead quality, reporting and brand fit.', 'Several agents already on the project.', ['Tracked campaigns and honest reports', 'Handling enquiries quickly'], 'Meets the team, tries one project, reviews results.', 'Talk about your project'])
  },
  PROPERTY_MANAGERS: {
    group: 'PARTNERS', name: 'Property managers', audience: 'Firms that manage homes for owners.', channels: ['LINKEDIN', 'EMAIL'],
    hypotheses: h(['A steady way to fill empty units.', 'Units across several buildings.', 'All areas we serve.', ['Can we list many units at once?', 'Who handles viewings?'], 'Repeating the same work on many sites.', 'Time saved and tenant quality.', 'Doubt that it saves work.', ['Keeping listings up to date', 'Filling units faster with better details'], 'Tries a few units, then adds the rest.', 'Set up an agency account'])
  },
  ESTATE_AGENTS: {
    group: 'PARTNERS', name: 'Estate agents', audience: 'Independent agents and agencies who could list with us.', channels: ['LINKEDIN', 'FACEBOOK', 'WHATSAPP'],
    hypotheses: h(['Real enquiries and tools that save time.', 'Their own listings.', 'All areas we serve.', ['How do I get more property leads?', 'How do I register as an estate agent in Kenya?'], 'Unserious enquiries and lost follow-ups.', 'Enquiry quality, fairness and ease of use.', 'Already pay for other sites.', ['Answering enquiries quickly', 'Better listing photos', 'Registration and practising certificates'], 'Hears from a colleague, lists one home, stays if enquiries are real.', 'Join as an agent'])
  },
  CORPORATE_PARTNERS: {
    group: 'PARTNERS', name: 'Corporate partners', audience: 'Banks, movers, insurers, furnishers and employers who serve the same customers.', channels: ['LINKEDIN', 'EMAIL'],
    hypotheses: h(['A useful offer for their customers or staff.', 'Not looking for property themselves.', 'Nairobi and Kiambu.', ['How could we help our staff find housing?', 'How would a partnership be measured?'], 'Partnerships that produce nothing measurable.', 'Fit, effort and measurable results.', 'No obvious owner inside the company.', ['Moving-day partners', 'Staff housing support'], 'Introduced on LinkedIn, meets, runs a small pilot.', 'Suggest a partnership'])
  },
} as const satisfies Record<string, Definition>;
export type NicheId = keyof typeof NICHES;
export const NICHE_IDS = Object.keys(NICHES) as [NicheId, ...NicheId[]];
export const nicheDefinition = (id: NicheId): Definition => NICHES[id];

export const NICHE_STATUSES = ['UNRESEARCHED', 'EMERGING', 'ACTIVE', 'PAUSED'] as const;
export type NicheStatus = (typeof NICHE_STATUSES)[number];
export const EVIDENCE_SOURCES = ['OWN_RECORDS', 'OFFICIAL', 'RESEARCH', 'INTERVIEW', 'NEWS', 'OTHER'] as const;
export type EvidenceSource = (typeof EVIDENCE_SOURCES)[number];
export const EVIDENCE_QUALITY = ['STRONG', 'FAIR', 'WEAK'] as const;
export type EvidenceQuality = (typeof EVIDENCE_QUALITY)[number];

export interface NicheStatement { id: string; field: NicheField; text: string; kind: StatementKind; evidenceIds: string[]; byUid: string; at: string }
export interface NicheRecord { id: NicheId; status: NicheStatus; priority: 'PRIMARY' | 'SECONDARY' | null; statements: NicheStatement[]; researchedAt: string; verifiedAt: string | null; updatedBy: string; updatedAt: string }
export interface NicheEvidence { id: string; nicheId: NicheId; source: EvidenceSource; title: string; url: string | null; finding: string; quality: EvidenceQuality; observedOn: string; recordedBy: string; at: string }

/** The starting assumptions, as statements that still need evidence. */
export function startingStatements(id: NicheId, at: string): NicheStatement[] {
  const d = nicheDefinition(id);
  const all: [NicheField, readonly string[]][] = [...(Object.entries(d.hypotheses) as [NicheField, string[]][]), ['channels', d.channels]];
  return all.flatMap(([field, texts]) => texts.map((text, i) => ({ id: `${field}_${i}`, field, text, kind: 'HYPOTHESIS' as const, evidenceIds: [], byUid: 'system', at })));
}

export type Confidence = 'NONE' | 'LOW' | 'MEDIUM' | 'HIGH';
export const CONFIDENCE_METHOD = 'High: three or more strong or fair pieces of evidence from the last 180 days, at least one from our own records. Medium: two, or one strong. Low: anything less. Evidence older than 180 days does not count.';
const FRESH_MS = 180 * 86400_000;
export function nicheConfidence(evidence: Pick<NicheEvidence, 'quality' | 'source' | 'observedOn'>[], now: Date): Confidence {
  if (!evidence.length) return 'NONE';
  const good = evidence.filter((e) => e.quality !== 'WEAK' && now.getTime() - Date.parse(e.observedOn) <= FRESH_MS);
  if (good.length >= 3 && good.some((e) => e.source === 'OWN_RECORDS')) return 'HIGH';
  return good.length >= 2 || good.some((e) => e.quality === 'STRONG') ? 'MEDIUM' : 'LOW';
}
/** Fields nobody has confirmed yet. */
export const nicheGaps = (statements: Pick<NicheStatement, 'field' | 'kind'>[]) => NICHE_FIELD_KEYS.filter((f) => !statements.some((s) => s.field === f && (s.kind === 'VERIFIED_FACT' || s.kind === 'USER_PROVIDED')));

type Home = { listingType: ListingType; propertyType: PropertyType; bedrooms: number; furnishing?: Furnishing };
export function nicheFits(id: NicheId, p: Home): boolean {
  const m = nicheDefinition(id).match;
  return !!m && m.listing === p.listingType && (!m.types || m.types.includes(p.propertyType)) && p.bedrooms >= (m.minBeds ?? 0) && p.bedrooms <= (m.maxBeds ?? 99) && (!m.furnishing || m.furnishing === p.furnishing);
}
/** Groups that suit the home someone asked about. A suggestion for staff to check, made by fixed rules and not by AI. */
export const suggestNiches = (p: Home): NicheId[] => NICHE_IDS.filter((id) => nicheFits(id, p)).sort((a, b) => specificity(b) - specificity(a)).slice(0, 4);
const specificity = (id: NicheId) => { const m = nicheDefinition(id).match!; return (m.furnishing ? 4 : 0) + (m.minBeds || m.maxBeds ? 2 : 0) + (m.types ? 10 - Math.min(9, m.types.length) : 0); };

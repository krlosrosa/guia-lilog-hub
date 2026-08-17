<!-- BEGIN:business-context-pack -->
# Business Context Pack
<!-- updated:2026-08-15 -->
<!-- generator: /gerar-product-context -->

> Functional view of the product for business stakeholders — what the product does, for whom, and how it fits the business. For the technical view (architecture, APIs, infrastructure), see `PRODUCT_CONTEXT_PACK.md`.

## 1. Product Vision
Guia Comercial is a city-by-city commercial guide operated as a franchise network. The head office opens new cities and appoints a franchisee to run each one; local business owners join by themselves with their Google account and build an attractive listing — photos, opening hours, address on a map, contact channels. Every city gets its own web address, and residents browse a public showcase of the businesses around them. Businesses pay a monthly fee after a free trial period, and the local franchisee automatically earns a commission on everything collected in their cities. On top of the directory, the product understands what each business actually does — so a resident can eventually ask for "a place to have lunch nearby that is open now" in plain language instead of browsing categories — and gives franchisees an AI assistant that produces ready-to-publish marketing campaigns for their city.

## 2. Capability Map

```mermaid
mindmap
  root((Guia Comercial))
    Network Management
      City onboarding
      Franchisee management
      City pricing
    Business Listings
      Self-service sign-up
      Guided listing builder
      Media management
      Location and opening hours
    Reputation
      Customer reviews
      Owner replies
      Review moderation
    Monetization
      Subscriptions and trial
      Add-on modules and services
      Self-service payment
      Automatic commissions
      Delinquency control
    Discovery Intelligence
      Business classification
      Automatic understanding of each business
      Natural-language search
      Conversational guide
      Human curation
    Marketing Assistance
      Campaign agents
      Brand identity
      Content and image generation
    Public Showcase
      Per-city discovery site
    Access and Security
      Role-based access
      Secure sign-in
```

| Business Area | Capability | Description |
|---|---|---|
| Network Management | City onboarding | The ability to open a city in the network, give it its own web address, and activate or pause it |
| Network Management | Franchisee management | The ability to recruit franchisees, assign the cities they operate, register their payout account, and manage their status |
| Network Management | City pricing | The ability to set the monthly price charged to businesses in each city, with existing contracts keeping the price they signed |
| Business Listings | Self-service sign-up | The ability for business owners to join on their own with their Google account, with no back-office involvement |
| Business Listings | Guided listing builder | The ability to build a listing step by step with visible progress, so an incomplete listing never reaches the public |
| Business Listings | Media management | The ability to publish a cover image, a logo and a photo gallery |
| Business Listings | Location and opening hours | The ability to pinpoint the business on a map (address filled automatically from the postal code) and publish weekly opening hours |
| Reputation | Customer reviews | The ability to collect ratings and comments from customers and show an overall reputation per business |
| Reputation | Owner replies | The ability for an owner to publicly reply once to each review, and edit or remove that reply |
| Reputation | Review moderation | The ability for an owner to report an unfair review and for the head office to judge it |
| Monetization | Subscriptions and trial | The ability to give every new business a free trial period and then charge a monthly fee priced per city |
| Monetization | Add-on modules and services | The ability to sell recurring extras and one-off services from a central catalog |
| Monetization | Self-service payment | The ability for owners to pay by card or instant transfer on the provider's secure page, change their payment method, and cancel on their own |
| Monetization | Automatic commissions | The ability to split every payment automatically so the local franchisee is paid without manual transfers |
| Monetization | Delinquency control | The ability to give a grace period after a missed payment and then remove the business from the public showcase until it pays |
| Discovery Intelligence | Business classification | The ability to organize businesses into categories, subcategories and attributes that are standard across the network but adjustable city by city |
| Discovery Intelligence | Automatic understanding of each business | The ability to infer the services, specialties and search terms of a business from what its owner wrote, without asking extra questions |
| Discovery Intelligence | Natural-language search | The ability to find businesses from a question in everyday language, ranked by relevance, reputation, distance and whether they are open |
| Discovery Intelligence | Conversational guide | The ability to answer a resident's plain-language request over a chat with a short list of matching businesses, remember the recent conversation to offer more options, and give an honest answer when nothing fits |
| Discovery Intelligence | Human curation | The ability for the head office and franchisees to review and correct what the system inferred, with corrections protected from being overwritten |
| Marketing Assistance | Campaign agents | The ability to offer franchisees a catalog of marketing assistants, each with its own interview and output, updatable without a new release |
| Marketing Assistance | Brand identity | The ability to record a franchisee's brand name and colour palette so generated material looks consistent |
| Marketing Assistance | Content and image generation | The ability to generate campaign copy and images for feed, stories and reels, then refine any piece, within a monthly usage allowance |
| Public Showcase | Per-city discovery site | The ability for residents to browse the businesses of their city on a public site, with no sign-in |
| Access and Security | Role-based access | The ability to give head office, franchisees and business owners access only to their own areas and their own cities |
| Access and Security | Secure sign-in | The ability to sign in safely, with temporary passwords for new franchisees and protection against repeated failed attempts |

## 3. Feature Catalog

| Feature | What it does | Who uses it | Status |
|---|---|---|---|
| City registry | Create and edit cities with their own web address; activate or deactivate them | Head office | Available |
| Franchisee registry | Create franchisees with a temporary password, assign cities, set the commission percentage | Head office | Available |
| Franchisee payout account | Register the account that receives the franchisee's share, with a pending-account watchlist | Head office, franchisees | Available |
| City pricing | Set the monthly price per city; existing contracts keep their original price | Head office | Available |
| Add-on catalog | Maintain the recurring modules and one-off services businesses can buy | Head office | Available |
| Owner sign-in with Google | Business owners join and return with their Google account, already tied to the city they arrived from | Business owners | Available |
| City selection | Owners arriving without a recognizable city address choose their city | Business owners | Available |
| Owner profile completion | Owners confirm their contact details before managing listings | Business owners | Available |
| Guided listing builder | Four ordered steps — identity, media, business profile with map, hours and contact — with a progress bar and resume hint | Business owners | Available |
| Map location picker | Address filled automatically from the postal code plus a draggable pin for the exact spot | Business owners | Available |
| Photo management | Upload and organize cover, logo and gallery images | Business owners | Available |
| Listing status control | Activate or pause a listing at any time | Business owners | Available |
| Free trial | Every new business is publicly visible for a trial period with nothing to pay | Business owners | Available |
| Subscription checkout | Contract the monthly plan on the payment provider's secure page, by card or instant transfer | Business owners | Available |
| Add-on purchase | Buy extra modules or one-off services from the catalog | Business owners | Available |
| Payment method change | Switch card or payment method without cancelling the plan | Business owners | Available |
| Self-service cancellation | Cancel the plan and stay published until the end of the paid period | Business owners | Available |
| Invoice history | See every charge, its status and its due date, and pay an open one | Business owners | Available |
| Billing overview | See the current billing situation of each business, including trial and grace deadlines | Business owners | Available |
| Grace period and suspension | A missed payment starts a tolerance window; after it, the business stops appearing publicly until it pays | Business owners, head office | Built — enforcement currently switched off |
| Commission statement | See every commission earned, its status, and an aggregated summary | Franchisees | Available |
| Client portfolio | See the businesses in the franchisee's cities and how each one is paying | Franchisees | Available |
| Customer reviews | Ratings and comments per business with an overall reputation summary and star distribution | Business owners, residents | Available |
| Review replies | Reply publicly to a review once, then edit or remove the reply | Business owners | Available |
| Review reporting | Report an unfair review for head-office judgement, one open report at a time | Business owners | Available |
| Network taxonomy | Maintain the standard categories, subcategories, attributes and popular search terms of the whole network | Head office | Available |
| City taxonomy | Add categories that only make sense locally, and switch off network ones that do not apply, without affecting other cities | Head office, franchisees | Available |
| Automatic business understanding | Reads what the owner wrote and infers the services, specialties and search terms of the business, only reprocessing when the text actually changes | — (runs in the background) | Available |
| Curation queue | Review what was inferred, prioritized by low confidence, and correct it; corrections are never overwritten by the automation | Head office, franchisees | Available |
| Natural-language search | Ask a question in everyday language and get relevant businesses ranked by similarity, reputation, distance and whether they are open, with the reasoning visible | Head office | Available for internal validation |
| Conversational city guide | Residents ask for what they need in plain language and receive a short list of matching businesses, can ask for more options, and get an honest answer when nothing fits | Residents | Built and testable internally — a head-office test console is live; the live messaging channel (WhatsApp) is still pending |
| Conversational guide test console | Head office picks a city, chats with the guide as a resident would, and inspects why each result was chosen | Head office | Available |
| Marketing agent catalog | Browse the available campaign assistants for the franchisee's city | Franchisees | Available |
| Brand profile | Record brand name and colour palette used in generated material | Franchisees | Available |
| Campaign interview | An adaptive set of questions that gathers what the assistant needs before generating | Franchisees | Available |
| Pre-generation review | Check and edit the answers before spending an AI generation | Franchisees | Available |
| Campaign generation | Produces copy and images for feed, stories and reels; text is immediate, images arrive shortly after | Franchisees | Available |
| Content refinement | Ask for a new version of any piece of copy or image | Franchisees | Available |
| Campaign history | Revisit, reuse or delete previously generated campaigns | Franchisees | Available |
| Monthly AI allowance | Caps how many AI generations each franchisee can use per month | Head office, franchisees | Available |
| Public city showcase | Public site per city where residents browse local businesses as cards or a list | Residents | Available |
| First-access password change | New franchisees must set their own password on first sign-in | Franchisees, head office | Available |

## 4. User Roles & Permissions

| Role | What they can do |
|---|---|
| Head office | Open and manage cities; recruit franchisees, assign their cities and set commission percentages; set monthly prices and maintain the add-on catalog; maintain the network taxonomy and adjust any city's; review and correct what the automation inferred about businesses; test natural-language search and the conversational guide; configure the marketing assistants offered to franchisees |
| Franchisee | Manage the taxonomy and the curation queue of the cities they operate; register the account that receives their commissions; follow their commission statement and their client portfolio; generate and refine marketing campaigns within a monthly allowance |
| Business owner | Join with Google, complete their profile, and create and maintain the listings of their own businesses in their city; contract, change or cancel the subscription and buy add-ons; follow invoices and billing status; reply to and report reviews |
| Resident / visitor | Browse the public showcase of their city without signing in, and leave reviews of businesses |

A franchisee only ever sees the cities assigned to them, and a business owner only ever sees the businesses they own in the city they signed in from.

## 5. Key User Journeys

**Opening a city for business**

```mermaid
flowchart LR
    A[Head office opens a city] --> B[Sets the monthly price]
    B --> C[Recruits a franchisee]
    C --> D[Assigns the city and registers the payout account]
    D --> E[City ready to receive businesses]
```

**A business owner joining and starting to pay**

```mermaid
flowchart LR
    F[Owner visits their city's site] --> G[Signs in with Google]
    G --> H[Completes personal profile]
    H --> I[Creates the business]
    I --> J[Fills identity, media, profile with map, hours and contact]
    J --> K[Listing complete and visible during the free trial]
    K --> L[Contracts the plan on the secure payment page]
    L --> M[Payment confirmed: business stays published]
    M --> N[Franchisee's commission paid automatically]
```

**A missed payment**

```mermaid
flowchart LR
    O[Monthly charge falls due unpaid] --> P[Tolerance period starts, business stays visible]
    P --> Q{Paid within the tolerance?}
    Q -->|yes| R[Back to normal]
    Q -->|no| S[Business removed from the public showcase until it pays]
```

**Understanding and finding a business**

```mermaid
flowchart LR
    T[Owner describes the business and picks its category] --> U[System infers services, specialties and search terms]
    U --> V[Business becomes findable by meaning, not just by category]
    U --> W[Low-confidence cases go to the curation queue]
    W --> X[Head office or franchisee corrects it]
    X --> Y[Correction is permanent and protected from the automation]
```

**A franchisee producing a campaign**

```mermaid
flowchart LR
    Z[Franchisee sets brand name and colours] --> AA[Picks an assistant from the catalog]
    AA --> AB[Answers the interview]
    AB --> AC[Reviews and edits the answers]
    AC --> AD[Copy is generated immediately, images follow]
    AD --> AE[Refines any piece until satisfied]
```

## 6. External Connections

| System | What it's used for |
|---|---|
| Google | Lets business owners sign in with the account they already have |
| Payment provider (Asaas) | Hosts the secure payment page, charges monthly fees and one-off purchases, and splits each payment so the franchisee receives their commission automatically |
| AI providers (OpenAI, Higgsfield) | Understand what each business does, power search by meaning, and write and illustrate marketing campaigns |
| Postal code lookup service | Fills in the address automatically from the postal code |
| Map service | Shows the map and finds coordinates so the business appears in the right place |
| Web analytics | Measures how people use the portals |
| Messaging providers (WhatsApp) | Intended channel for residents to ask the city guide for recommendations; the guide already works through an internal test console while the live channel is pending |

## 7. Glossary (Ubiquitous Language)

| Term | Meaning |
|---|---|
| City | A locality opened in the network, with its own web address, its own price and its own set of businesses |
| Franchisee | The local partner who operates one or more cities and earns a commission on what those cities collect |
| Commission rate | The percentage of each payment that belongs to the local franchisee |
| Payout account | The franchisee's account that receives their share of each payment; without it, no commission can be split |
| Establishment | A local business listed in the guide |
| Owner | The person who manages one or more businesses in a city |
| Listing completion | How much of the business profile is filled in; only a complete listing can reach the public showcase |
| Showcase | The public site where residents browse the businesses of a city |
| Showcase eligibility | Whether a business currently qualifies to appear publicly — it must be active, complete and in good standing |
| Free trial | The initial period in which a new business is publicly visible with nothing to pay |
| Grace period | The tolerance window after a missed payment during which the business stays visible |
| Suspended | A business that stopped appearing publicly because it did not pay after the tolerance window |
| Awaiting pricing | A business whose trial ended but whose city has no price set yet; it stays visible and is not charged |
| Base plan | The main monthly subscription of a business |
| Module | A recurring paid extra bought on top of the base plan |
| Service | A one-off paid item bought from the catalog |
| Checkout session | A single attempt to pay on the provider's secure page; only one can be open at a time per purchase |
| Category and subcategory | The two levels that classify a business; the second is required whenever the first has options beneath it |
| Attribute | A searchable characteristic of a business, valid only for the categories that allow it |
| Synonym | An everyday term people use to search for a category or attribute |
| Network taxonomy | The standard classification shared by every city |
| City taxonomy | Local additions and switched-off items that apply to one city only |
| Business understanding | What the system inferred about a business — its services, specialties and search terms — and how confident it is |
| Curation | The human review that confirms or corrects what was inferred; a curated business is never re-inferred automatically |
| Search by meaning | Finding businesses from a question in everyday language rather than by browsing categories |
| Relevance score | The combination of meaning match, reputation, distance and being open now that orders search results |
| Conversational guide | The chat that answers a resident's plain-language request with matching businesses and remembers the recent conversation to offer more |
| Refinement | A short follow-up ("any others?") that asks the guide for more options to the same request, skipping the ones already shown |
| Marketing assistant | A configurable AI agent that interviews the franchisee and produces a campaign |
| Brand profile | The franchisee's brand name and colour palette applied to generated material |
| Campaign | A set of generated pieces for feed, stories and reels |
| Monthly allowance | The cap on AI generations a franchisee can use in a calendar month |
| City context | The city a visitor or owner is working in, derived from the web address they arrived through |
| Temporary password | The first-access password given to a new franchisee, which must be changed on first sign-in |
<!-- END:business-context-pack -->

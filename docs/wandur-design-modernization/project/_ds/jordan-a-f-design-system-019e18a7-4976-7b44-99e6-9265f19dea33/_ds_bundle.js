/* @ds-bundle: {"format":3,"namespace":"JordanAFDesignSystem_019e18","components":[],"sourceHashes":{"ui_kits/portfolio/app.jsx":"21d6331fc70e","ui_kits/portfolio/components.jsx":"df26f37d50cc","ui_kits/portfolio/data.js":"96ca8b28c805","ui_kits/portfolio/views.jsx":"7e0346dba0b5"},"inlinedExternals":[],"unexposedExports":[]} */

(() => {

const __ds_ns = (window.JordanAFDesignSystem_019e18 = window.JordanAFDesignSystem_019e18 || {});

const __ds_scope = {};

(__ds_ns.__errors = __ds_ns.__errors || []);

// ui_kits/portfolio/app.jsx
try { (() => {
/* global React, ReactDOM, LeftPanel, ProjectCard, TopNav, CartDrawer, ProductDetail, Archive */
const {
  useState: useStateA
} = React;
function Lookbook({
  entries,
  onOpen
}) {
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    className: "section-header"
  }, /*#__PURE__*/React.createElement("h2", null, "Selected Work")), /*#__PURE__*/React.createElement("div", null, entries.map((e, i) => /*#__PURE__*/React.createElement(ProjectCard, {
    key: e.slug,
    entry: e,
    index: i,
    onOpen: onOpen
  }))), /*#__PURE__*/React.createElement("div", {
    className: "footer"
  }, /*#__PURE__*/React.createElement("p", null, "\xA9 ", new Date().getFullYear(), " JordanAF-Dev")));
}
function App() {
  const entries = window.ENTRIES;
  const [route, setRoute] = useStateA({
    view: 'lookbook'
  }); // {view, slug?}
  const [cartOpen, setCartOpen] = useStateA(false);
  const [menuOpen, setMenuOpen] = useStateA(false);
  const isMobile = window.matchMedia('(max-width: 999px)').matches;
  function navigate(r) {
    setRoute(r);
    setMenuOpen(false);
    document.querySelector('.main')?.scrollTo(0, 0);
  }
  function openEntry(entry) {
    navigate({
      view: 'project',
      slug: entry.slug
    });
  }
  const activePage = route.view === 'project' ? 'lookbook' : route.view;
  const idx = entries.findIndex(e => e.slug === route.slug);
  const entry = entries[idx];
  const prev = entries[(idx - 1 + entries.length) % entries.length];
  const next = entries[(idx + 1) % entries.length];
  return /*#__PURE__*/React.createElement("div", {
    className: "app"
  }, /*#__PURE__*/React.createElement(LeftPanel, {
    activePage: activePage,
    onNavigate: navigate,
    onContact: () => setCartOpen(true),
    open: menuOpen,
    onClose: () => setMenuOpen(false),
    isMobile: isMobile
  }), /*#__PURE__*/React.createElement("main", {
    className: "main"
  }, /*#__PURE__*/React.createElement(TopNav, {
    activePage: activePage,
    onNavigate: navigate,
    onContact: () => setCartOpen(true),
    onMenu: () => setMenuOpen(true)
  }), route.view === 'lookbook' && /*#__PURE__*/React.createElement(Lookbook, {
    entries: entries,
    onOpen: openEntry
  }), route.view === 'archive' && /*#__PURE__*/React.createElement(Archive, {
    entries: entries,
    onOpen: openEntry
  }), route.view === 'project' && entry && /*#__PURE__*/React.createElement(ProductDetail, {
    entry: entry,
    prev: prev,
    next: next,
    onContact: () => setCartOpen(true),
    onOpen: openEntry
  })), /*#__PURE__*/React.createElement(CartDrawer, {
    open: cartOpen,
    onClose: () => setCartOpen(false)
  }));
}
ReactDOM.createRoot(document.getElementById('root')).render(/*#__PURE__*/React.createElement(App, null));
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/portfolio/app.jsx", error: String((e && e.message) || e) }); }

// ui_kits/portfolio/components.jsx
try { (() => {
/* global React */
const {
  useState,
  useEffect,
  useRef
} = React;

// ---------------------------------------------------------------- LeftPanel
function LeftPanel({
  activePage,
  onNavigate,
  onContact,
  open,
  onClose,
  isMobile
}) {
  const [avail, setAvail] = useState('Available Q3 2026');
  useEffect(() => {
    setAvail(`Available ${window.getCurrentQuarterLabel()}`);
  }, []);
  const cells = [{
    key: 'lookbook',
    label: 'Portfolio',
    title: 'Selected Work',
    marquee: 'Selected Work',
    action: () => onNavigate({
      view: 'lookbook'
    })
  }, {
    key: 'archive',
    label: 'Archive',
    title: 'All Projects',
    marquee: 'All Projects',
    action: () => onNavigate({
      view: 'archive'
    })
  }, {
    key: 'services',
    label: 'Services',
    title: 'What I Do',
    marquee: 'What I Do',
    action: () => onNavigate({
      view: 'lookbook'
    })
  }, {
    key: 'contact',
    label: 'Contact',
    title: 'Get In Touch',
    marquee: 'Get In Touch',
    action: onContact
  }];
  return /*#__PURE__*/React.createElement(React.Fragment, null, isMobile && open && /*#__PURE__*/React.createElement("div", {
    className: "lp-backdrop",
    onClick: onClose
  }), /*#__PURE__*/React.createElement("aside", {
    className: `left-panel${open ? ' open' : ''}`
  }, /*#__PURE__*/React.createElement("button", {
    className: "lp-close",
    onClick: onClose
  }, "\xD7 Close"), /*#__PURE__*/React.createElement("div", {
    className: "lp-header"
  }, /*#__PURE__*/React.createElement("div", {
    className: "lp-brand"
  }, /*#__PURE__*/React.createElement("h1", null, "Jordan A.F."), /*#__PURE__*/React.createElement("p", {
    className: "tag"
  }, "Shopify & JS/TS Development"), /*#__PURE__*/React.createElement("div", {
    className: "lp-avail"
  }, /*#__PURE__*/React.createElement("span", {
    className: "dot"
  }), /*#__PURE__*/React.createElement("span", null, avail))), /*#__PURE__*/React.createElement("div", {
    className: "lp-row2"
  }, /*#__PURE__*/React.createElement("div", {
    className: "lp-photo"
  }, /*#__PURE__*/React.createElement("img", {
    className: "grayscale-hover",
    src: "../../assets/profile-pic.jpg",
    alt: "Jordan A.F."
  })), /*#__PURE__*/React.createElement("div", {
    className: "lp-about"
  }, /*#__PURE__*/React.createElement("p", null, "I am a Shopify / JavaScript developer with over 5 years of experience building eCommerce storefronts for everyone from boutique shops to enterprise brands serving 1M+ monthly visitors.")))), /*#__PURE__*/React.createElement("div", {
    className: "bento"
  }, cells.map(c => /*#__PURE__*/React.createElement("button", {
    key: c.key,
    className: `nav-cell${activePage === c.key ? ' active' : ''}`,
    onClick: c.action
  }, /*#__PURE__*/React.createElement("div", {
    className: "marquee",
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("div", {
    className: "track"
  }, [0, 1, 2, 3].map(i => /*#__PURE__*/React.createElement("span", {
    key: i
  }, c.marquee)))), /*#__PURE__*/React.createElement("span", {
    className: "label"
  }, c.label), /*#__PURE__*/React.createElement("span", {
    className: "title"
  }, c.title)))), /*#__PURE__*/React.createElement("div", {
    className: "lp-tags"
  }, /*#__PURE__*/React.createElement("div", {
    className: "pills"
  }, ['Shopify Plus', 'Liquid', 'JS', 'TypeScript', 'React', 'Next'].map(t => /*#__PURE__*/React.createElement("span", {
    className: "pill",
    key: t
  }, t))))));
}

// ---------------------------------------------------------------- ProjectCard
function ProjectCard({
  entry,
  index,
  onOpen
}) {
  const label = String(index + 1).padStart(3, '0');
  const dotClass = entry.status === 'ACTIVE' ? 'dot-active' : entry.status === 'ARCHIVED' ? 'dot-archived' : 'dot-complete';
  return /*#__PURE__*/React.createElement("article", {
    className: "project-card",
    onClick: () => onOpen(entry),
    style: {
      cursor: 'pointer'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "pc-header"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("h3", null, entry.title), /*#__PURE__*/React.createElement("p", {
    className: "sub"
  }, entry.subtitle)), /*#__PURE__*/React.createElement("div", {
    className: "pc-right"
  }, /*#__PURE__*/React.createElement("p", {
    className: "year"
  }, entry.year), /*#__PURE__*/React.createElement("span", {
    className: "pc-status"
  }, /*#__PURE__*/React.createElement("p", null, entry.status), /*#__PURE__*/React.createElement("span", {
    className: `dot ${dotClass}`
  })))), /*#__PURE__*/React.createElement("div", {
    className: "pc-image"
  }, /*#__PURE__*/React.createElement("img", {
    className: "grayscale-hover",
    src: entry.images[0],
    alt: entry.title
  }), /*#__PURE__*/React.createElement("div", {
    className: "pc-counter"
  }, label), /*#__PURE__*/React.createElement("div", {
    className: "pc-overlay"
  }, /*#__PURE__*/React.createElement("span", null, "Learn More \u2192"))));
}

// ---------------------------------------------------------------- TopNav (mobile)
function TopNav({
  activePage,
  onNavigate,
  onContact,
  onMenu
}) {
  return /*#__PURE__*/React.createElement("nav", {
    className: "topnav"
  }, /*#__PURE__*/React.createElement("div", {
    className: "left"
  }, /*#__PURE__*/React.createElement("button", {
    className: "nav-link",
    onClick: onMenu
  }, "Menu"), /*#__PURE__*/React.createElement("a", {
    className: `nav-link${activePage === 'lookbook' ? ' active' : ''}`,
    onClick: () => onNavigate({
      view: 'lookbook'
    })
  }, "Home"), /*#__PURE__*/React.createElement("a", {
    className: `nav-link${activePage === 'archive' ? ' active' : ''}`,
    onClick: () => onNavigate({
      view: 'archive'
    })
  }, "Archive")), /*#__PURE__*/React.createElement("button", {
    className: "contact",
    onClick: onContact
  }, "Contact Me"));
}

// ---------------------------------------------------------------- Accordion
function Accordion({
  title,
  children,
  defaultOpen
}) {
  const [open, setOpen] = useState(!!defaultOpen);
  return /*#__PURE__*/React.createElement("div", {
    className: "accordion"
  }, /*#__PURE__*/React.createElement("button", {
    className: `acc-trigger${open ? ' open' : ''}`,
    onClick: () => setOpen(o => !o)
  }, /*#__PURE__*/React.createElement("span", {
    className: "t"
  }, title), /*#__PURE__*/React.createElement("span", {
    className: "plus",
    "aria-hidden": "true"
  }, "+")), /*#__PURE__*/React.createElement("div", {
    className: `acc-content${open ? ' open' : ''}`
  }, /*#__PURE__*/React.createElement("div", {
    className: "acc-inner"
  }, /*#__PURE__*/React.createElement("div", {
    className: "acc-text"
  }, children))));
}

// ---------------------------------------------------------------- CartDrawer
function CartDrawer({
  open,
  onClose
}) {
  const [status, setStatus] = useState('idle');
  const [form, setForm] = useState({
    company: '',
    details: '',
    email: ''
  });
  useEffect(() => {
    if (open) {
      setStatus('idle');
    }
  }, [open]);
  function change(e) {
    setForm(p => ({
      ...p,
      [e.target.name]: e.target.value
    }));
  }
  function submit(e) {
    e.preventDefault();
    setStatus('loading');
    setTimeout(() => setStatus('success'), 900); // mock — real site POSTs /api/contact
  }
  return /*#__PURE__*/React.createElement(React.Fragment, null, open && /*#__PURE__*/React.createElement("div", {
    className: "cart-backdrop",
    onClick: onClose
  }), /*#__PURE__*/React.createElement("aside", {
    className: `cart-drawer${open ? ' open' : ''}`,
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "Request Engagement"
  }, /*#__PURE__*/React.createElement("div", {
    className: "cd-header"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("p", {
    className: "req"
  }, "Request Engagement"), /*#__PURE__*/React.createElement("p", {
    className: "h"
  }, "Contact")), /*#__PURE__*/React.createElement("button", {
    className: "cd-close",
    onClick: onClose
  }, "Close \u2715")), /*#__PURE__*/React.createElement("div", {
    className: "cd-summary"
  }, /*#__PURE__*/React.createElement("div", {
    className: "cd-item"
  }, /*#__PURE__*/React.createElement("div", {
    className: "hrow"
  }, /*#__PURE__*/React.createElement("span", null, "Item"), /*#__PURE__*/React.createElement("span", null, "Qty")), /*#__PURE__*/React.createElement("div", {
    className: "brow"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("p", {
    className: "name"
  }, "Freelance Developer Engagement"), /*#__PURE__*/React.createElement("p", {
    className: "desc"
  }, "Specialized Shopify & JS/TS Services")), /*#__PURE__*/React.createElement("span", {
    className: "qty"
  }, "1\xD7")))), status === 'success' ? /*#__PURE__*/React.createElement("div", {
    className: "cd-success"
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("p", {
    className: "ms"
  }, "Message Sent"), /*#__PURE__*/React.createElement("p", {
    className: "sub"
  }, "We'll be in touch within 24 hours."))) : /*#__PURE__*/React.createElement("form", {
    className: "cd-form",
    onSubmit: submit
  }, /*#__PURE__*/React.createElement("label", null, /*#__PURE__*/React.createElement("span", {
    className: "lbl"
  }, "Company Name"), /*#__PURE__*/React.createElement("input", {
    type: "text",
    name: "company",
    value: form.company,
    onChange: change,
    placeholder: "Enter your organization",
    required: true
  })), /*#__PURE__*/React.createElement("label", null, /*#__PURE__*/React.createElement("span", {
    className: "lbl"
  }, "Project Details"), /*#__PURE__*/React.createElement("textarea", {
    name: "details",
    rows: 4,
    value: form.details,
    onChange: change,
    placeholder: "Briefly describe your technical objectives",
    required: true
  })), /*#__PURE__*/React.createElement("label", null, /*#__PURE__*/React.createElement("span", {
    className: "lbl"
  }, "Contact Email"), /*#__PURE__*/React.createElement("input", {
    type: "email",
    name: "email",
    value: form.email,
    onChange: change,
    placeholder: "email@domain.com",
    required: true
  })), /*#__PURE__*/React.createElement("div", {
    className: "cd-submit-wrap"
  }, /*#__PURE__*/React.createElement("button", {
    type: "submit",
    className: "cd-submit",
    disabled: status === 'loading'
  }, status === 'loading' ? 'Sending…' : 'Place Order'), /*#__PURE__*/React.createElement("p", {
    className: "cd-fine"
  }, "discounts applied at checkout")))));
}
Object.assign(window, {
  LeftPanel,
  ProjectCard,
  TopNav,
  Accordion,
  CartDrawer
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/portfolio/components.jsx", error: String((e && e.message) || e) }); }

// ui_kits/portfolio/data.js
try { (() => {
// Real portfolio data — lifted verbatim from portfolio-site/src/data/jobRoles.ts
// The repo's projects[] array is empty, so every entry is a jobRole (Overview accordion).
window.ENTRIES = [{
  type: 'jobRole',
  slug: 'true-classic',
  title: 'True Classic',
  subtitle: 'Shopify Plus Developer',
  client: 'True Classic',
  year: 'July 2024 - Aug 2025',
  category: 'SHOPIFY PLUS',
  tech: ['Shopify Plus', 'Liquid', 'JS', 'REST API', 'HTML', 'SCSS', 'React', 'GraphQL', 'Figma', 'Cursor', 'Devin'],
  status: 'COMPLETE',
  description: "As part of a lean, high-velocity frontend team at True Classic, one of the fastest-growing DTC menswear brands in the U.S., I contributed to a Shopify Plus storefront serving over 80,000 daily visitors across 190 global markets. Working within a 3 to 8 person team, I shipped CRO-driven features under shifting priorities, using A/B test data to validate decisions and maximize conversion at every stage of the funnel.\n\nKey deliverables included a lazy-loading multi-collection product grid built to work around Shopify's platform limitations, a Metaobject-driven multi-level mobile menu with animated accordion navigation and breadcrumbs, and a custom internationalization layer handling locale detection, country and language selection, and multi-language support.",
  images: ['../../assets/projects/true-classic-product-cards.jpeg', '../../assets/projects/true-classic-megamenu.jpeg', '../../assets/projects/true-classic-quickadd.jpeg'],
  featured: true
}, {
  type: 'jobRole',
  slug: 'staze',
  title: 'Staze',
  subtitle: 'Shopify Developer',
  client: 'Staze',
  year: 'Nov 2021 - Aug 2024',
  category: 'SHOPIFY',
  tech: ['Shopify', 'Liquid', 'JS', 'HTML', 'CSS', 'Illustrator'],
  status: 'COMPLETE',
  description: 'Maintained and rebuilt the Shopify theme for Staze, a boutique herbal storage brand, translating a fresh redesign into a fully functional storefront. Developed custom templates, sections, and interactive features including pop-ups, dropdowns, and animations to enhance UX/UI and responsiveness using HTML, CSS, JavaScript, and Liquid. Rounded out the role with third-party app integration, performance optimization, SEO improvements, and ongoing technical troubleshooting to keep the store running smoothly.',
  images: ['../../assets/projects/staze-homepage.jpg', '../../assets/projects/staze-custom-trio.jpeg'],
  featured: true
}, {
  type: 'jobRole',
  slug: 'simplehuman',
  title: 'Simplehuman',
  subtitle: 'Shopify Plus Developer',
  client: 'Simplehuman',
  year: 'Dec 2023 - May 2024',
  category: 'SHOPIFY',
  tech: ['Shopify Plus', 'Liquid', 'JS', 'Rest API', 'HTML', 'SCSS', 'Figma'],
  status: 'COMPLETE',
  description: "As one of two Shopify developers on the e-commerce team at Simplehuman I helped maintain an international Shopify Plus store built on a custom theme and CMS system. I was a full-time, on-site contractor collaborating closely with our copywriters, designers, and marketing team to launch new products, build out site features, and keep content fresh across all regions.\n\nResponsibilities ranged from updating product data, to integrating Shopify's search app, and building a custom product configuration form on the PDP. Using Liquid, JavaScript, jQuery, Figma and SCSS I improved site performance, SEO, translations, and metafield management to deliver a unique and enjoyable shopping experience for tens of thousands of daily visitors.",
  images: ['../../assets/projects/simplehuman-product-config.jpg'],
  featured: true
}, {
  type: 'jobRole',
  slug: 'undefined-agency',
  title: 'Undefined Agency',
  subtitle: 'Agency Web Developer',
  client: 'Undefined Agency',
  year: 'July 2021 - July 2023',
  category: 'SHOPIFY',
  tech: ['Shopify', 'Liquid', 'JS', 'HTML', 'CSS', 'API Integration', 'Adobe', 'GSAP', 'Wordpress', 'PHP'],
  status: 'COMPLETE',
  description: 'As the primary developer at a boutique web design agency specializing in Shopify and WordPress, I built, improved, and optimized over 40 websites across e-commerce, non-profits, local businesses, and medical practices. Adept at taking a site design and translating it into a pixel-perfect, fully responsive implementation using HTML, CSS, and vanilla JavaScript — with deep expertise in Shopify theme development, Liquid templating, and app integration.\n\nKnown for leading projects end-to-end and collaborating directly with clients on design decisions, project management, and troubleshooting. Highly adaptable — including picking up new technologies as needed, such as learning PHP to build custom WordPress plugins when off-the-shelf solutions fell short.',
  images: ['../../assets/projects/undefined-atitlan-boots.jpg', '../../assets/projects/undefined-command-coffee.jpg', '../../assets/projects/staze-custom-trio.jpeg'],
  featured: true
}];

// Current-quarter availability label, recomputed like the real site's date.ts
window.getCurrentQuarterLabel = function () {
  const now = new Date();
  const q = Math.floor(now.getMonth() / 3) + 1;
  return `Q${q} ${now.getFullYear()}`;
};
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/portfolio/data.js", error: String((e && e.message) || e) }); }

// ui_kits/portfolio/views.jsx
try { (() => {
/* global React, Accordion */
const {
  useState: useStateV,
  useEffect: useEffectV
} = React;

// ---------------------------------------------------------------- Slideshow modal
function Slideshow({
  images,
  index,
  onClose
}) {
  const [cur, setCur] = useStateV(index);
  useEffectV(() => {
    setCur(index);
  }, [index]);
  useEffectV(() => {
    function key(e) {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') setCur(c => (c - 1 + images.length) % images.length);
      if (e.key === 'ArrowRight') setCur(c => (c + 1) % images.length);
    }
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [images.length, onClose]);
  const pad = n => String(n).padStart(2, '0');
  return /*#__PURE__*/React.createElement("div", {
    className: "modal",
    onClick: e => {
      if (e.target.classList.contains('modal')) onClose();
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "modal-bar"
  }, /*#__PURE__*/React.createElement("span", {
    className: "ct"
  }, pad(cur + 1), " / ", pad(images.length)), /*#__PURE__*/React.createElement("button", {
    className: "cl",
    onClick: onClose
  }, "Close \xD7")), /*#__PURE__*/React.createElement("div", {
    className: "modal-body"
  }, /*#__PURE__*/React.createElement("button", {
    className: "nav",
    onClick: () => setCur(c => (c - 1 + images.length) % images.length)
  }, "\u2190 Prev"), /*#__PURE__*/React.createElement("div", {
    className: "stage"
  }, /*#__PURE__*/React.createElement("img", {
    src: images[cur],
    alt: `Image ${cur + 1}`
  })), /*#__PURE__*/React.createElement("button", {
    className: "nav",
    onClick: () => setCur(c => (c + 1) % images.length)
  }, "Next \u2192")));
}

// ---------------------------------------------------------------- Product Detail
function ProductDetail({
  entry,
  prev,
  next,
  onContact,
  onOpen
}) {
  const [slide, setSlide] = useStateV(-1);
  const isProject = entry.type === 'project';
  return /*#__PURE__*/React.createElement("div", {
    className: "pd"
  }, /*#__PURE__*/React.createElement("div", {
    className: "pd-hero"
  }, /*#__PURE__*/React.createElement("h1", null, entry.title), isProject && /*#__PURE__*/React.createElement("p", {
    className: "muted",
    style: {
      fontSize: 15,
      lineHeight: 1.7,
      marginBottom: 16,
      maxWidth: 500
    }
  }, entry.description), /*#__PURE__*/React.createElement("div", {
    className: "pills"
  }, entry.tech.map(t => /*#__PURE__*/React.createElement("span", {
    className: "pill",
    key: t
  }, t)))), /*#__PURE__*/React.createElement("div", {
    className: "pd-body"
  }, /*#__PURE__*/React.createElement("div", {
    className: "pd-left"
  }, /*#__PURE__*/React.createElement("div", {
    className: "pd-gallery"
  }, entry.images.map((src, i) => /*#__PURE__*/React.createElement("div", {
    className: "frame",
    key: i,
    onClick: () => setSlide(i)
  }, /*#__PURE__*/React.createElement("img", {
    className: "grayscale-hover",
    src: src,
    alt: `${entry.title} ${i + 1}`
  }))))), /*#__PURE__*/React.createElement("div", {
    className: "pd-right"
  }, /*#__PURE__*/React.createElement("div", {
    className: "pd-accordions"
  }, isProject ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(Accordion, {
    title: "The Challenge",
    defaultOpen: true
  }, entry.challenge), /*#__PURE__*/React.createElement(Accordion, {
    title: "The Architecture"
  }, entry.architecture), /*#__PURE__*/React.createElement(Accordion, {
    title: "The Results"
  }, entry.results)) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(Accordion, {
    title: "Overview",
    defaultOpen: true
  }, entry.description), entry.responsibilities && /*#__PURE__*/React.createElement(Accordion, {
    title: "Responsibilities"
  }, entry.responsibilities), entry.technologies && /*#__PURE__*/React.createElement(Accordion, {
    title: "Technologies"
  }, entry.technologies))), /*#__PURE__*/React.createElement("div", {
    className: "pd-cta-region"
  }, /*#__PURE__*/React.createElement("div", {
    className: "pd-cta"
  }, isProject ? /*#__PURE__*/React.createElement("div", {
    className: "cta-grid"
  }, /*#__PURE__*/React.createElement("button", {
    className: "cta-btn",
    onClick: onContact
  }, "Get In Touch"), /*#__PURE__*/React.createElement("div", {
    className: "spec"
  }, /*#__PURE__*/React.createElement("div", {
    className: "head"
  }, /*#__PURE__*/React.createElement("p", null, "Technical Architecture")), [['Frontend', entry.tech[0] || '—'], ['Commerce', entry.tech[1] || '—'], ['Animation', entry.tech[2] || '—'], ['Infra', 'Cloudflare Pages']].map(([k, v]) => /*#__PURE__*/React.createElement("div", {
    className: "srow",
    key: k
  }, /*#__PURE__*/React.createElement("span", {
    className: "k"
  }, k), /*#__PURE__*/React.createElement("span", {
    className: "v"
  }, v))))) : /*#__PURE__*/React.createElement("button", {
    className: "cta-btn",
    onClick: onContact
  }, "Contact Me \u2192")), /*#__PURE__*/React.createElement("div", {
    className: "pd-footnav"
  }, /*#__PURE__*/React.createElement("a", {
    onClick: () => onOpen(prev)
  }, "\u2190 ", prev.title), /*#__PURE__*/React.createElement("a", {
    onClick: () => onOpen(next)
  }, next.title, " \u2192"))))), slide >= 0 && /*#__PURE__*/React.createElement(Slideshow, {
    images: entry.images,
    index: slide,
    onClose: () => setSlide(-1)
  }));
}

// ---------------------------------------------------------------- Archive
function Archive({
  entries,
  onOpen
}) {
  const startYear = y => parseInt((y.match(/\d{4}/) || ['0'])[0], 10);
  const sorted = [...entries].sort((a, b) => startYear(b.year) - startYear(a.year));
  return /*#__PURE__*/React.createElement("div", {
    className: "archive"
  }, /*#__PURE__*/React.createElement("div", {
    className: "section-header"
  }, /*#__PURE__*/React.createElement("h2", null, "Archive")), /*#__PURE__*/React.createElement("table", null, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", {
    style: {
      width: 130
    }
  }, "Year"), /*#__PURE__*/React.createElement("th", null, "Project"), /*#__PURE__*/React.createElement("th", {
    className: "hide-md"
  }, "Client"), /*#__PURE__*/React.createElement("th", {
    className: "hide-lg"
  }, "Tech"), /*#__PURE__*/React.createElement("th", {
    style: {
      width: 96
    }
  }, "Link"))), /*#__PURE__*/React.createElement("tbody", null, sorted.map(e => /*#__PURE__*/React.createElement("tr", {
    className: "row",
    key: e.slug,
    onClick: () => onOpen(e)
  }, /*#__PURE__*/React.createElement("td", {
    className: "yr"
  }, e.year), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("p", {
    className: "ti"
  }, e.title), /*#__PURE__*/React.createElement("p", {
    className: "cat"
  }, e.category, " | ", e.type === 'jobRole' ? 'ROLE' : 'PROJECT')), /*#__PURE__*/React.createElement("td", {
    className: "cl hide-md"
  }, e.client || '—'), /*#__PURE__*/React.createElement("td", {
    className: "hide-lg"
  }, /*#__PURE__*/React.createElement("div", {
    className: "techcell"
  }, e.tech.slice(0, 3).map(t => /*#__PURE__*/React.createElement("span", {
    className: "tp",
    key: t
  }, t)))), /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("span", {
    className: "lnk"
  }, "View \u2192")))))), /*#__PURE__*/React.createElement("div", {
    className: "footer"
  }, /*#__PURE__*/React.createElement("p", null, "\xA9 ", new Date().getFullYear(), " JordanAF-Dev")));
}
Object.assign(window, {
  ProductDetail,
  Archive,
  Slideshow
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/portfolio/views.jsx", error: String((e && e.message) || e) }); }

})();

import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import Seo from "../components/Seo";
import galleryService from "../services/gallery.service";
import {
  BUSINESS_ADDRESS,
  GOOGLE_MAPS_LINK,
  WHATSAPP_LINK,
} from "../data/businessInfo";
import "../../public/css/kolkata-3d-printing.css";

/* ==========================================================================
   JSON-LD Structured Data for /3d-printing-kolkata
   ========================================================================== */
const KOLKATA_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "LocalBusiness",
      "@id": "https://printynozzle.in/#business",
      name: "Printynozzle 3D printing service",
      alternateName: "Printynozzle",
      url: "https://printynozzle.in/3d-printing-kolkata",
      image: "https://printynozzle.in/images/logo-final.png?v=2",
      telephone: "+919836609063",
      email: "info.printynozzle@gmail.com",
      priceRange: "₹",
      paymentAccepted: "UPI, Google Pay, PhonePe, Paytm, Cash",
      address: {
        "@type": "PostalAddress",
        streetAddress: "Indira Nagar Block 3, Indira Nagar, Sodepur, Panihati",
        addressLocality: "Kolkata",
        addressRegion: "West Bengal",
        postalCode: "700110",
        addressCountry: "IN",
      },
      areaServed: [
        "Sodepur",
        "Panihati",
        "Barrackpore",
        "Khardaha",
        "Agarpara",
        "Belgharia",
        "Dum Dum",
        "Salt Lake",
        "Kolkata",
        "India",
      ],
      openingHoursSpecification: [
        {
          "@type": "OpeningHoursSpecification",
          dayOfWeek: [
            "Monday",
            "Tuesday",
            "Wednesday",
            "Thursday",
            "Friday",
            "Saturday",
          ],
          opens: "07:00",
          closes: "23:30",
        },
        {
          "@type": "OpeningHoursSpecification",
          dayOfWeek: "Sunday",
          opens: "10:00",
          closes: "18:00",
        },
      ],
    },
    {
      "@type": "Service",
      serviceType: "Custom & Multicolour 3D Printing Service in Kolkata",
      provider: {
        "@id": "https://printynozzle.in/#business",
      },
      areaServed: {
        "@type": "City",
        name: "Kolkata",
      },
      url: "https://printynozzle.in/3d-printing-kolkata",
      offers: {
        "@type": "Offer",
        availability: "https://schema.org/InStock",
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: 4.5,
          priceCurrency: "INR",
          unitText: "per gram",
        },
      },
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "How much does 3D printing cost in Kolkata at Printynozzle?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Custom 3D printing at Printynozzle starts at ₹4.50 per gram for PLA and PLA+, ₹5.50/g for PETG, ₹6.00/g for PLA Matte, ₹8.00/g for ABS and ASA, and ₹10.00/g for flexible TPU. Send your 3D file on WhatsApp (+91 98366 09063) for a quick quote.",
          },
        },
        {
          "@type": "Question",
          name: "What file formats do you accept, and can you design a 3D model from a sketch?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "We accept .STL, .3MF, .OBJ, and .STEP files. If you do not have a 3D file, share your dimensions, reference photos, or a rough sketch on WhatsApp and we can create a custom 3D model for you.",
          },
        },
        {
          "@type": "Question",
          name: "Do you offer multicolour 3D printing and college robotics prototyping?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes. We offer both single-colour and multicolour 3D printing, custom electronics enclosures, mechanical brackets, miniatures, lithophanes, and personalized gifts. We also stock ESP32, Arduino, sensors, servo motors, displays, filaments, and lithium battery packs for school, college, and university robotics projects.",
          },
        },
        {
          "@type": "Question",
          name: "Can I pick up my order in Kolkata or get doorstep delivery?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes. You can pick up your order from our Sodepur, Panihati workshop (Indira Nagar Block 3, Kolkata 700110) or choose fast local delivery across Barrackpore, Khardaha, Agarpara, Belgharia, Dum Dum, Salt Lake, and Kolkata. We also ship across India with free standard shipping on orders over ₹999.",
          },
        },
        {
          "@type": "Question",
          name: "What payment methods do you accept?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "We accept UPI, Google Pay, PhonePe, Paytm, and Cash. We do not accept credit or debit cards.",
          },
        },
      ],
    },
  ],
};

const PRINT_ITEMS = [
  {
    title: "Custom & Multicolour 3D Printing",
    text: "Print from .STL, .3MF, .OBJ, or .STEP files—or share a sketch for custom 3D modeling.",
    icon: "bi-boxes",
  },
  {
    title: "Materials Available",
    text: "PLA, PETG, TPU, ABS, and ASA for decorative, flexible, and high-strength functional parts.",
    icon: "bi-stack",
  },
  {
    title: "Prototyping & Enclosures",
    text: "Custom electronics enclosures, mechanical brackets, gears, miniatures, lithophanes, and personalized gifts.",
    icon: "bi-gear-wide-connected",
  },
  {
    title: "Robotics & Electronics Store",
    text: "In-stock ESP32, Arduino UNO/Nano, sensors, servo motors, displays, soldering kits, filaments, and lithium battery packs.",
    icon: "bi-cpu",
  },
];

const ORDER_STEPS = [
  {
    title: "Send your file",
    text: "Send your .STL / .3MF / .STEP file or sketch on WhatsApp (+91 98366 09063).",
  },
  {
    title: "Choose your specs",
    text: "Choose your material, colour, and quantity.",
  },
  {
    title: "Get it delivered",
    text: "Get a quick quote and receive your prints via Sodepur pickup or fast delivery.",
  },
];

const DELIVERY_AREAS = [
  "Barrackpore",
  "Khardaha",
  "Agarpara",
  "Belgharia",
  "Dum Dum",
  "Salt Lake",
  "Kolkata",
];

const PRICING_ROWS = [
  { material: "PLA / PLA+", price: "₹4.50/g" },
  { material: "PLA Matte", price: "₹6.00/g" },
  { material: "PETG / PETG HS", price: "₹5.50/g" },
  { material: "ABS / ASA", price: "₹8.00/g" },
  { material: "TPU", price: "₹10.00/g" },
];

const DEFAULT_GALLERY_ALT =
  "Custom 3D printed model by Printynozzle in Sodepur, Kolkata";

/* Older uploads stored the raw file name in alt_text; never ship those to Google. */
const isFilenameText = (text) =>
  /\.(jpe?g|png|gif|webp|svg|avif|bmp|tiff?)$/i.test(String(text || "").trim()) ||
  /^(img|dsc|photo|pxl|whatsapp|screenshot)[-_\s]/i.test(String(text || "").trim());

const galleryAltText = (img) => {
  const value = String(img?.alt_text || "").trim();
  return value && !isFilenameText(value) ? value : DEFAULT_GALLERY_ALT;
};

const galleryCaptionText = (img) => {
  const caption = String(img?.caption || "").trim();
  if (caption && !isFilenameText(caption)) return caption;
  const alt = String(img?.alt_text || "").trim();
  return alt && !isFilenameText(alt) ? alt : "";
};

const KOLKATA_FAQS = [
  {
    question:
      "How much does 3D printing cost in Kolkata at Printynozzle?",
    answer:
      "Custom 3D printing at Printynozzle starts at ₹4.50 per gram for PLA and PLA+, ₹5.50/g for PETG, ₹6.00/g for PLA Matte, ₹8.00/g for ABS and ASA, and ₹10.00/g for flexible TPU. Send your 3D file on WhatsApp (+91 98366 09063) for a quick quote.",
  },
  {
    question:
      "What file formats do you accept, and can you design a 3D model from a sketch?",
    answer:
      "We accept .STL, .3MF, .OBJ, and .STEP files. If you do not have a 3D file, share your dimensions, reference photos, or a rough sketch on WhatsApp and we can create a custom 3D model for you.",
  },
  {
    question: "Do you offer multicolour 3D printing and college robotics prototyping?",
    answer:
      "Yes. We offer both single-colour and multicolour 3D printing, custom electronics enclosures, mechanical brackets, miniatures, lithophanes, and personalized gifts. We also stock ESP32, Arduino, sensors, servo motors, displays, filaments, and lithium battery packs for school, college, and university robotics projects.",
  },
  {
    question: "Can I pick up my order in Kolkata or get doorstep delivery?",
    answer:
      "Yes. You can pick up your order from our Sodepur, Panihati workshop (Indira Nagar Block 3, Kolkata 700110) or choose fast local delivery across Barrackpore, Khardaha, Agarpara, Belgharia, Dum Dum, Salt Lake, and Kolkata. We also ship across India with free standard shipping on orders over ₹999.",
  },
  {
    question: "What payment methods do you accept?",
    answer:
      "We accept UPI, Google Pay, PhonePe, Paytm, and Cash. We do not accept credit or debit cards.",
  },
];

export default function Kolkata3dPrinting() {
  const [galleryImages, setGalleryImages] = useState([]);
  const [galleryLoading, setGalleryLoading] = useState(true);
  const [openFaq, setOpenFaq] = useState(null);

  useEffect(() => {
    let active = true;
    const loadGallery = async () => {
      try {
        const res = await galleryService.getGallery();
        if (active) {
          setGalleryImages(Array.isArray(res.data?.data) ? res.data.data : []);
        }
      } catch {
        if (active) setGalleryImages([]);
      } finally {
        if (active) setGalleryLoading(false);
      }
    };
    loadGallery();
    return () => {
      active = false;
    };
  }, []);

  const toggleFaq = (id) => {
    setOpenFaq((prev) => (prev === id ? null : id));
  };

  return (
    <div className="kolkata-page">
      <Seo
        title="3D Printing Service in Kolkata | Custom & Multicolour Prints – Printynozzle"
        description="Custom & multicolour 3D printing shop in Sodepur, Kolkata starting at ₹4.50/g. PLA, PETG, TPU, ABS & ASA from STL, 3MF, OBJ & STEP files. Local pickup, Kolkata delivery & pan-India shipping."
        canonical="https://printynozzle.in/3d-printing-kolkata"
        jsonLd={KOLKATA_JSON_LD}
      />

      {/* ================= HERO ================= */}
      <section className="kolkata-hero">
        <div className="kolkata-hero-inner">
          <div className="kolkata-hero-copy">
            <span className="kolkata-eyebrow">
              <i className="bi bi-geo-alt"></i>
              Sodepur · Panihati · Kolkata
            </span>

            <h1 className="kolkata-title">
              Custom &amp; Multicolour 3D Printing Service in Kolkata
            </h1>

            <p className="kolkata-intro">
              Printynozzle is a Sodepur, Kolkata-based 3D printing shop,
              custom 3D model design studio, and electronics &amp; robotics
              components store. Whether you are a student building a college
              robotics project, an engineer testing a functional prototype,
              or looking for a custom 3D-printed gift, we deliver clean,
              accurate prints with fast turnaround.
            </p>

            <div className="kolkata-hero-actions">
              <a
                className="kolkata-btn kolkata-btn-primary"
                href={WHATSAPP_LINK}
                target="_blank"
                rel="noopener noreferrer"
              >
                <i className="bi bi-whatsapp"></i>
                Get a Quote on WhatsApp
              </a>

              <Link className="kolkata-btn kolkata-btn-ghost" to="/contact">
                Contact &amp; Location
                <i className="bi bi-arrow-right"></i>
              </Link>
            </div>

            <ul className="kolkata-hero-points">
              <li>
                <i className="bi bi-check-circle-fill"></i>
                Fast local delivery in Kolkata
              </li>
              <li>
                <i className="bi bi-check-circle-fill"></i>
                Pan-India shipping
              </li>
              <li>
                <i className="bi bi-check-circle-fill"></i>
                Free shipping over ₹999
              </li>
            </ul>
          </div>

          <div className="kolkata-hero-visual">
            <img
              src="/images/3d_printer_hero.jpg"
              alt="3D printer printing a custom multicolour part at Printynozzle in Sodepur, Kolkata"
            />
            <div className="kolkata-hero-badge">
              <i className="bi bi-printer"></i>
              <span>
                <strong>Printynozzle</strong>
                Custom 3D printing in Kolkata
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ================= WHAT WE PRINT ================= */}
      <section className="kolkata-section">
        <div className="kolkata-section-head">
          <h2>What We Print &amp; Supply</h2>
          <p>
            From one-off prototypes to multicolour display pieces and
            ready-to-use robotics parts.
          </p>
        </div>

        <div className="kolkata-card-grid">
          {PRINT_ITEMS.map((item) => (
            <article className="kolkata-card" key={item.title}>
              <span className="kolkata-card-icon">
                <i className={`bi ${item.icon}`}></i>
              </span>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ================= PRICING TABLE (NEW) ================= */}
      <section id="kolkata-pricing" className="kolkata-section">
        <div className="kolkata-section-head">
          <h2>3D Printing Rates in Kolkata</h2>
          <p>
            Transparent per-gram pricing for custom FDM 3D printing in
            Kolkata. Upload your file or message us on WhatsApp for an exact
            quote.
          </p>
        </div>

        <div className="kolkata-pricing-wrap">
          <table className="kolkata-pricing-table">
            <thead>
              <tr>
                <th>Material</th>
                <th>Price</th>
              </tr>
            </thead>
            <tbody>
              {PRICING_ROWS.map((row) => (
                <tr key={row.material}>
                  <td>{row.material}</td>
                  <td>{row.price}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="kolkata-pricing-note">
          All prices are inclusive of GST.{" "}
          <a
            href="https://wa.me/919836609063"
            target="_blank"
            rel="noopener noreferrer"
          >
            Get an Instant Quote on WhatsApp (+91 98366 09063)
          </a>
        </p>

        <div className="kolkata-pricing-actions">
          <Link className="kolkata-btn kolkata-btn-primary" to="/3d-printing">
            Explore Full 3D Printing Service
            <i className="bi bi-arrow-right"></i>
          </Link>
        </div>
      </section>

      {/* ================= HOW TO ORDER ================= */}
      <section className="kolkata-section kolkata-section-alt">
        <div className="kolkata-section-head">
          <h2>How to Order</h2>
          <p>Three simple steps from your file to a finished print.</p>
        </div>

        <div className="kolkata-steps">
          {ORDER_STEPS.map((step, index) => (
            <article className="kolkata-step" key={step.title}>
              <span className="kolkata-step-number">{index + 1}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ================= AREAS WE SERVE ================= */}
      <section className="kolkata-section">
        <div className="kolkata-section-head">
          <h2>Areas We Serve in Kolkata &amp; Across India</h2>
          <p>
            Pick up your order at our Sodepur shop or get it delivered to your
            doorstep.
          </p>
        </div>

        <div className="kolkata-area-grid">
          <div className="kolkata-area-card">
            <h3>
              <i className="bi bi-shop"></i>
              Pickup available at
            </h3>
            <a
              href={GOOGLE_MAPS_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="kolkata-address"
            >
              {BUSINESS_ADDRESS}
            </a>
            <a
              href={GOOGLE_MAPS_LINK}
              target="_blank"
              rel="noopener noreferrer"
              className="kolkata-map-link"
            >
              View on Google Maps <i className="bi bi-box-arrow-up-right"></i>
            </a>

            <div className="kolkata-hours">
              <p className="kolkata-hours-title">
                <i className="bi bi-clock"></i>
                Workshop opening hours
              </p>
              <ul>
                <li>
                  <span>Monday–Saturday</span>
                  <strong>7:00 AM – 11:30 PM</strong>
                </li>
                <li>
                  <span>Sunday</span>
                  <strong>10:00 AM – 6:00 PM</strong>
                </li>
              </ul>
            </div>
          </div>

          <div className="kolkata-area-card">
            <h3>
              <i className="bi bi-truck"></i>
              Fast local delivery
            </h3>
            <div className="kolkata-chips">
              {DELIVERY_AREAS.map((area) => (
                <span key={area}>{area}</span>
              ))}
            </div>
            <p className="kolkata-area-note">
              Along with pan-India shipping via Printynozzle.
            </p>
            <p className="kolkata-shipping-note">
              <i className="bi bi-box-seam"></i>
              Free shipping on orders over ₹999.
            </p>
          </div>
        </div>
      </section>

      {/* ================= GALLERY (NEW) ================= */}
      <section id="kolkata-gallery" className="kolkata-section kolkata-section-alt">
        <div className="kolkata-section-head">
          <h2>Recent 3D Prints from Our Kolkata Workshop</h2>
          <p>
            Custom models, multicolour prints, robotics parts and prototypes
            made at our Sodepur, Panihati facility.
          </p>
        </div>

        {galleryLoading ? (
          <div className="kolkata-empty">Loading gallery…</div>
        ) : galleryImages.length === 0 ? (
          <div className="kolkata-empty">
            No prints uploaded yet. Add photos from the Admin → Kolkata
            Gallery tab.
          </div>
        ) : (
          <div className="kolkata-gallery-grid">
            {galleryImages.map((img) => {
              const alt = galleryAltText(img);
              const caption = galleryCaptionText(img);
              return (
                <figure
                  key={img.id}
                  className="kolkata-gallery-item"
                >
                  <img
                    src={img.image_url || img.url}
                    alt={alt}
                    loading="lazy"
                  />
                  {caption && (
                    <figcaption className="kolkata-gallery-caption">
                      {caption}
                    </figcaption>
                  )}
                </figure>
              );
            })}
          </div>
        )}
      </section>

      {/* ================= FAQs (NEW) ================= */}
      <section id="kolkata-faqs" className="kolkata-section">
        <div className="kolkata-section-head">
          <h2>Frequently Asked Questions — 3D Printing in Kolkata</h2>
          <p>
            Everything you need to know about custom 3D printing, pricing and
            delivery in Kolkata.
          </p>
        </div>

        <div className="kolkata-faq-grid">
          <div className="kolkata-faq-column">
            {KOLKATA_FAQS.filter((_, index) => index % 2 === 0).map((faq, index) => {
              const id = `kolkata-faq-left-${index}`;
              const isOpen = openFaq === id;
              return (
                <div
                  key={id}
                  className={`kolkata-faq-item ${isOpen ? "open" : ""}`}
                >
                  <button
                    type="button"
                    className="kolkata-faq-header"
                    onClick={() => toggleFaq(id)}
                  >
                    <span className="kolkata-faq-question">{faq.question}</span>
                    <span className="kolkata-faq-icon">
                      <i className="bi bi-chevron-down"></i>
                    </span>
                  </button>
                  {isOpen && (
                    <div className="kolkata-faq-body">{faq.answer}</div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="kolkata-faq-column">
            {KOLKATA_FAQS.filter((_, index) => index % 2 === 1).map((faq, index) => {
              const id = `kolkata-faq-right-${index}`;
              const isOpen = openFaq === id;
              return (
                <div
                  key={id}
                  className={`kolkata-faq-item ${isOpen ? "open" : ""}`}
                >
                  <button
                    type="button"
                    className="kolkata-faq-header"
                    onClick={() => toggleFaq(id)}
                  >
                    <span className="kolkata-faq-question">{faq.question}</span>
                    <span className="kolkata-faq-icon">
                      <i className="bi bi-chevron-down"></i>
                    </span>
                  </button>
                  {isOpen && (
                    <div className="kolkata-faq-body">{faq.answer}</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================= CTA ================= */}
      <section className="kolkata-cta">
        <div className="kolkata-cta-inner">
          <div>
            <h2>Ready to print your idea?</h2>
            <p>
              Send your 3D file, dimensions, or sketch on WhatsApp and get a
              quick quote from our Kolkata workshop.
            </p>
          </div>
          <a
            className="kolkata-btn kolkata-btn-primary kolkata-btn-lg"
            href={WHATSAPP_LINK}
            target="_blank"
            rel="noopener noreferrer"
          >
            <i className="bi bi-whatsapp"></i>
            Get a Quote on WhatsApp
          </a>
        </div>
      </section>
    </div>
  );
}

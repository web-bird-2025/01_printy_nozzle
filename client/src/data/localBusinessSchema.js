/*
  LocalBusiness + FAQPage structured data for Printynozzle.

  This is the exact schema supplied in the SEO requirements. Do not change
  the business information, contact details, opening hours or FAQ content.
*/

export const LOCAL_BUSINESS_SCHEMA = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "LocalBusiness",
      "@id": "https://printynozzle.in/#business",
      name: "Printynozzle 3D printing service",
      alternateName: "Printynozzle",
      url: "https://printynozzle.in/",
      logo: "https://printynozzle.in/images/logo.png",
      image: "https://printynozzle.in/images/home_hero/01.png",
      telephone: "+91-9836609063",
      email: "info.printynozzle@gmail.com",
      priceRange: "₹₹",
      description:
        "Custom 3D printing service, multicolour 3D printing, 3D model design, rapid prototyping, and electronics & robotics components store in Sodepur, Panihati, Kolkata.",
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
        "Khardaha",
        "Barrackpore",
        "Agarpara",
        "Belgharia",
        "Dum Dum",
        "Salt Lake",
        "Kolkata",
        "India",
      ],
      hasMap: "https://maps.google.com/maps?cid=4366708134368878241",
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
      paymentAccepted: "UPI, Google Pay, Cash",
      currenciesAccepted: "INR",
    },
    {
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "Do you accept .STL and .3MF files for custom 3D printing in Kolkata?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes, we accept .STL, .3MF, .OBJ, and .STEP files—as well as rough sketches—for custom and multicolour 3D printing in PLA, PETG, TPU, ABS, and ASA. Message us on WhatsApp at +91 98366 09063 for a quick quote.",
          },
        },
        {
          "@type": "Question",
          name: "Do you deliver 3D printed parts and electronics components across Kolkata and India?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes, we offer pickup from our Sodepur, Kolkata location as well as fast delivery across Kolkata (Barrackpore, Khardaha, Agarpara, Belgharia, Dum Dum, Salt Lake, and nearby areas) and pan-India via printynozzle.in.",
          },
        },
        {
          "@type": "Question",
          name: "Can you help with school and college robotics projects and custom enclosures?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Yes, we print custom electronics enclosures and functional robotics parts, and stock ESP32, Arduino, sensors, servo motors, displays, and modules for school, college, and university projects.",
          },
        },
        {
          "@type": "Question",
          name: "How do I get a price quote for a 3D print in Kolkata?",
          acceptedAnswer: {
            "@type": "Answer",
            text: "Send your 3D file or dimensions on WhatsApp at +91 98366 09063 along with your preferred material and quantity, and we will share a quote quickly.",
          },
        },
      ],
    },
  ],
};

/* The homepage does not display FAQ content, so it must not emit FAQPage
   structured data. It keeps only the LocalBusiness node. The Contact page
   (which renders the FAQs visibly) keeps the full graph. */
export const HOME_SCHEMA = {
  ...LOCAL_BUSINESS_SCHEMA,
  "@graph": LOCAL_BUSINESS_SCHEMA["@graph"].filter(
    (entry) => entry["@type"] !== "FAQPage"
  ),
};

/* The four Kolkata FAQs rendered on the Contact page are derived from the
   schema above so the visible content always matches the structured data. */
const faqPage = LOCAL_BUSINESS_SCHEMA["@graph"].find(
  (entry) => entry["@type"] === "FAQPage"
);

export const KOLKATA_FAQS = (faqPage?.mainEntity || []).map((item, index) => ({
  id: `kolkata-faq-${index + 1}`,
  question: item.name,
  answer: item.acceptedAnswer.text,
}));

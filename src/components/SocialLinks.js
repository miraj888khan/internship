import React from "react";
import { FaFacebookF, FaLinkedinIn, FaWhatsapp } from "react-icons/fa";
import { SiGmail } from "react-icons/si";

const SOCIAL_LINKS = [
  {
    name: "Facebook",
    href: "https://www.facebook.com/miraj.buzdar",
    icon: <FaFacebookF />,
  },
  {
    name: "LinkedIn",
    href: "https://www.linkedin.com/in/miraj-ahmed-b67a243a2/",
    icon: <FaLinkedinIn />,
  },
  {
    name: "WhatsApp",
    href: "https://wa.me/923330742974",
    icon: <FaWhatsapp />,
  },
  {
    name: "Gmail",
    href: "mailto:b.mirajahmed@gmail.com",
    icon: <SiGmail />,
  },
];

/**
 * Renders the portfolio owner's social icon list items for Home and Footer.
 */
function SocialLinks({ linkClassName = "", linkStyle }) {
  return (
    <>
      {SOCIAL_LINKS.map(({ name, href, icon }) => {
        const isMailto = href.startsWith("mailto:");
        return (
          <li className="social-icons" key={name}>
            <a
              href={href}
              aria-label={name}
              className={linkClassName || undefined}
              style={linkStyle}
              target={isMailto ? undefined : "_blank"}
              rel={isMailto ? undefined : "noopener noreferrer"}
            >
              {icon}
            </a>
          </li>
        );
      })}
    </>
  );
}

export default SocialLinks;

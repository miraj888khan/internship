import React from "react";
import { Container, Row, Col } from "react-bootstrap";
import SocialLinks from "./SocialLinks";

function Footer() {
  let date = new Date();
  let year = date.getFullYear();
  return (
    <Container fluid className="footer">
      <Row>
        <Col md="4" className="footer-copywright">
          <h3>Designed and Developed by Miraj Ahmed</h3>
        </Col>
        <Col md="4" className="footer-copywright">
          <h3>Copyright © {year} MA</h3>
        </Col>
        <Col md="4" className="footer-body">
          <ul className="footer-icons">
            <SocialLinks linkStyle={{ color: "white" }} />
          </ul>
        </Col>
      </Row>
    </Container>
  );
}

export default Footer;

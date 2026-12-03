import React from "react";
import { Container, Row, Col } from "react-bootstrap";
import avatarImg from "../../Assets/avatar.jpg";
import Home2 from "./Home2";
import Type from "./Type";
import SocialLinks from "../SocialLinks";

function Home() {
  return (
    <section>
      <Container fluid className="home-section" id="home">
        <Container className="home-content">
          <Row className="align-items-center">
            <Col md={6} className="home-header">
              <h2 className="heading">Hi, I am</h2>
              <h1 className="heading-name">
                <strong className="main-name">Miraj Ahmed</strong>
              </h1>

              <div className="hero-type-wrap">
                <Type />
              </div>

              <ul className="hero-social-links">
                <SocialLinks linkClassName="home-social-icons" />
              </ul>
            </Col>

            <Col md={6} className="hero-avatar-col">
              <img
                src={avatarImg}
                alt="Miraj Ahmed"
                className="img-fluid hero-avatar-img"
              />
            </Col>
          </Row>
        </Container>
      </Container>

      <Home2 />

      <Container fluid className="home-contact-section" id="contact">
        <Container>
          <Row style={{ paddingTop: "60px", paddingBottom: "70px" }}>
            <Col md={12} className="home-about-social">
              <h1>Find Me On</h1>
              <p>Feel free to connect with me</p>
              <ul className="home-about-social-links">
                <SocialLinks linkClassName="home-social-icons" />
              </ul>
            </Col>
          </Row>
        </Container>
      </Container>
    </section>
  );
}

export default Home;

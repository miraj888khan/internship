import React from "react";
import { Container, Row, Col } from "react-bootstrap";
import ProjectCard from "./ProjectCards";
import flightDb from "../../Assets/Projects/flightDb.svg";

function Projects() {
  return (
    <Container fluid className="project-section">
      <Container>
        <h1 className="project-heading">
          My Recent <strong className="purple">Works </strong>
        </h1>
        <p style={{ color: "#444444" }}>
          Here is a featured database project I've built.
        </p>
        <Row style={{ justifyContent: "center", paddingBottom: "10px" }}>
          <Col md={6} lg={5} className="project-card">
            <ProjectCard
              imgPath={flightDb}
              isBlog={false}
              title="Flight Price Tracking & Time-Series DB"
              description="Interactive relational and time-series flight database system with a normalized SQL schema, hybrid ranking search, live SQL query console, price history charting, and persistent CRUD snapshot management."
              internalDemoLink="/flight-db"
            />
          </Col>
        </Row>
      </Container>
    </Container>
  );
}

export default Projects;

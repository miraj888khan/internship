import React from "react";
import Card from "react-bootstrap/Card";
import Button from "react-bootstrap/Button";
import { Link } from "react-router-dom";
import { CgWebsite } from "react-icons/cg";
import { BsGithub } from "react-icons/bs";

function ProjectCards(props) {
  const cardMedia = (
    <Card.Img variant="top" src={props.imgPath} alt={props.title} />
  );

  return (
    <Card className="project-card-view">
      {props.internalDemoLink ? (
        <Link to={props.internalDemoLink} style={{ textDecoration: "none" }}>
          {cardMedia}
        </Link>
      ) : (
        cardMedia
      )}
      <Card.Body className="d-flex flex-column justify-content-between">
        <div>
          <Card.Title style={{ fontWeight: 800 }}>
            {props.internalDemoLink ? (
              <Link
                to={props.internalDemoLink}
                style={{ color: "inherit", textDecoration: "none" }}
              >
                {props.title}
              </Link>
            ) : (
              props.title
            )}
          </Card.Title>
          <Card.Text style={{ textAlign: "justify" }}>
            {props.description}
          </Card.Text>
        </div>

        <div className="mt-3">
          {props.internalDemoLink && (
            <Button
              as={Link}
              to={props.internalDemoLink}
              variant="primary"
              style={{ marginRight: props.ghLink ? "10px" : "0" }}
            >
              <CgWebsite /> &nbsp;
              {"Open Live App"}
            </Button>
          )}

          {props.ghLink && (
            <Button variant="primary" href={props.ghLink} target="_blank">
              <BsGithub /> &nbsp;
              {props.isBlog ? "Blog" : "GitHub"}
            </Button>
          )}

          {!props.isBlog && props.demoLink && (
            <Button
              variant="primary"
              href={props.demoLink}
              target="_blank"
              style={{ marginLeft: "10px" }}
            >
              <CgWebsite /> &nbsp;
              {"Demo"}
            </Button>
          )}
        </div>
      </Card.Body>
    </Card>
  );
}
export default ProjectCards;

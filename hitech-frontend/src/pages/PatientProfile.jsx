
import {
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  motion,
} from "framer-motion";

import { Link } from "react-router-dom";

import {
  ArrowLeft,
  ChevronRight,
  ClipboardList,
  ShieldCheck,
} from "lucide-react";

import PatientProfileLegacy from "./PatientProfileLegacy.jsx";

import "./patient-profile-step8.css";
import "./patient-profile-tabs-step8.css";

  
                                             
                         
                                  

                          
                        
                      
                                  
                                             
  

export default function PatientProfile() {
  const reducedMotion = useReducedMotion();

                                             
                       
                                             

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  const springConfig = {
    stiffness: 130,
    damping: 22,
    mass: 0.65,
  };

  const smoothX = useSpring(mouseX, springConfig);
  const smoothY = useSpring(mouseY, springConfig);

  const rotateX = useTransform(
    smoothY,
    (value) => `${value}deg`
  );

  const rotateY = useTransform(
    smoothX,
    (value) => `${value}deg`
  );

                                             
                                  
                                             

  function handlePointerMove(event) {
    if (
      reducedMotion ||
      event.pointerType !== "mouse"
    ) {
      return;
    }

    const card =
      event.currentTarget.querySelector(
        ".htpp-legacy .bg-white.border.rounded-3.p-4.mb-4"
      );

    if (!card || !card.contains(event.target)) {
      mouseX.set(0);
      mouseY.set(0);
      return;
    }

    const bounds = card.getBoundingClientRect();

    const relativeX =
      (event.clientX - bounds.left) /
        bounds.width -
      0.5;

    const relativeY =
      (event.clientY - bounds.top) /
        bounds.height -
      0.5;

    mouseX.set(relativeX * 3);
    mouseY.set(-relativeY * 3);
  }

  function resetTilt() {
    mouseX.set(0);
    mouseY.set(0);
  }

                                             
            
                                             

  return (
    <motion.main
      className="htpp-shell htpp-step85"
      initial={
        reducedMotion
          ? false
          : {
              opacity: 0,
              y: 14,
            }
      }
      animate={{
        opacity: 1,
        y: 0,
      }}
      transition={{
        duration: reducedMotion ? 0 : 0.4,
        ease: "easeOut",
      }}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
      style={{
        "--htpp-rotate-x": rotateX,
        "--htpp-rotate-y": rotateY,
      }}
    >
      {                         }

      <header className="htpp-pagebar">
        <div className="htpp-pagebar-left">
          <nav
            className="htpp-breadcrumb"
            aria-label="Breadcrumb"
          >
            <Link to="/dashboard">
              Dashboard
            </Link>

            <ChevronRight
              size={14}
              aria-hidden="true"
            />

            <Link to="/patients">
              Patients
            </Link>

            <ChevronRight
              size={14}
              aria-hidden="true"
            />

            <span aria-current="page">
              Patient Profile
            </span>
          </nav>

          <div className="htpp-title-line">
            <span className="htpp-title-icon">
              <ClipboardList size={22} />
            </span>

            <div>
              <h1>Patient Profile</h1>

              <p>
                Patient information, clinical history,
                and related medical records.
              </p>
            </div>
          </div>
        </div>

        <div className="htpp-pagebar-right">
          <span className="htpp-record-label">
            <ShieldCheck
              size={16}
              aria-hidden="true"
            />

            Patient Records
          </span>

          <motion.div
            whileHover={
              reducedMotion
                ? undefined
                : {
                    y: -2,
                    scale: 1.02,
                  }
            }
            whileTap={
              reducedMotion
                ? undefined
                : {
                    scale: 0.97,
                  }
            }
          >
            <Link
              to="/patients"
              className="htpp-back"
            >
              <ArrowLeft
                size={17}
                aria-hidden="true"
              />

              Back to Patients
            </Link>
          </motion.div>
        </div>
      </header>

      {   
                                              
                                            

                       
                  
                      
                         
                   
                
                   
                  
                            
                              
                             
        }

      <motion.div
        className="htpp-legacy"
        initial={
          reducedMotion
            ? false
            : {
                opacity: 0,
                y: 12,
              }
        }
        animate={{
          opacity: 1,
          y: 0,
        }}
        transition={{
          duration: reducedMotion ? 0 : 0.42,
          delay: reducedMotion ? 0 : 0.08,
          ease: "easeOut",
        }}
      >
        <PatientProfileLegacy />
      </motion.div>
    </motion.main>
  );
}

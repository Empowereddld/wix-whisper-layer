import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

const ScrollToTop = () => {
  const { pathname, hash } = useLocation();
  const navType = useNavigationType();
  const lastPathname = useRef(pathname);

  useEffect(() => {
    const changedPage = lastPathname.current !== pathname;
    lastPathname.current = pathname;

    if (hash.startsWith("#t=")) return;
    if (hash) {
      // Wait for the page to render, then scroll to the element
      setTimeout(() => {
        const el = document.querySelector(hash);
        if (el) {
          el.scrollIntoView({ behavior: "smooth" });
        }
      }, 100);
    } else if (navType !== "POP" && changedPage) {
      // Only moving to a different page resets the scroll. Changing a filter
      // or a picker option on the page you are already on leaves you put.
      window.scrollTo(0, 0);
    }
  }, [pathname, hash, navType]);

  return null;
};

export default ScrollToTop;

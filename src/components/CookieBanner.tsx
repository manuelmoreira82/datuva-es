import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";

/**
 * Aviso de cookies — informativo.
 *
 * La web solo usa almacenamiento técnico necesario (este propio aviso y, en su
 * caso, preferencias de interfaz); no hay analítica ni cookies de terceros. Ese
 * almacenamiento está exento de consentimiento (art. 22.2 LSSI-CE), así que el
 * banner solo informa: ni casillas obligatorias, ni condicionar la navegación.
 *
 * Si algún día se añade analítica (Cloudflare, GA, etc.), aquí hará falta un
 * banner con Aceptar / Rechazar / Configurar en igualdad, y actualizar la
 * Política de Cookies.
 */
const CLAVE_AVISO = "datuva-cookies-accepted";

const CookieBanner = () => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    try {
      if (!localStorage.getItem(CLAVE_AVISO)) setIsVisible(true);
    } catch {
      /* almacenamiento no disponible (modo privado, etc.): no mostramos nada */
    }
  }, []);

  const cerrar = () => {
    try {
      localStorage.setItem(CLAVE_AVISO, "true");
    } catch {
      /* si no se puede guardar, al menos ocultamos el aviso en esta sesión */
    }
    setIsVisible(false);
  };

  // En la portada espera a que se pase el hero, para no taparlo.
  const [pasadoHero, setPasadoHero] = useState(false);
  useEffect(() => {
    const mirar = () =>
      setPasadoHero(!document.getElementById("hero") || window.scrollY > window.innerHeight * 0.8);
    mirar();
    window.addEventListener("scroll", mirar, { passive: true });
    return () => window.removeEventListener("scroll", mirar);
  }, []);

  if (!isVisible || !pasadoHero) return null;

  return (
    <div className="fixed bottom-4 left-4 right-20 z-50 rounded-2xl border border-primary-foreground/10 bg-foreground/95 p-4 shadow-xl backdrop-blur-sm animate-fade-in-up sm:right-auto sm:max-w-sm">
      <div className="flex flex-col items-start gap-3">
        <p className="text-primary-foreground/80 text-xs leading-relaxed">
          Solo guardamos lo <strong>técnico necesario</strong>: ni analítica ni publicidad.{" "}
          <a href="/politica-cookies" className="text-gold underline hover:text-gold/80">
            Política de Cookies
          </a>{" "}
          y{" "}
          <a href="/privacidad" className="text-gold underline hover:text-gold/80">
            Política de Privacidad
          </a>
          .
        </p>
        <Button
          onClick={cerrar}
          className="bg-gold hover:bg-gold/90 text-foreground font-medium h-8 px-4 text-xs whitespace-nowrap"
        >
          Entendido
        </Button>
      </div>
    </div>
  );
};

export default CookieBanner;

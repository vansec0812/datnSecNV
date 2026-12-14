import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

const photos = [
  {
    path: "/phu-lo.jpg",
    place: "Nghĩa trang liệt sĩ Phù Lỗ, Hà Nội",
    year: "2022",
    credit: "Ltn12345",
    alt: "Những khóm hoa đỏ bên các hàng mộ tại Phù Lỗ",
    source:
      "https://commons.wikimedia.org/wiki/File%3A2022-07-26_Ngh%C4%A9a_trang_li%E1%BB%87t_s%C4%A9_x%C3%A3_Ph%E1%BB%A7_L%E1%BB%97%2C_H%C3%A0_N%E1%BB%99i_005.jpg",
    license: "CC BY-SA 4.0",
    terms: "https://creativecommons.org/licenses/by-sa/4.0/",
  },
  {
    path: "/truong-son.jpg",
    place: "Nghĩa trang liệt sĩ Trường Sơn, Quảng Trị",
    year: "2008",
    credit: "Liftold",
    alt: "Người viếng mộ dưới hàng cây trong một ngày mưa ở Trường Sơn",
    source:
      "https://commons.wikimedia.org/wiki/File%3ANgh%C4%A9a_trang_li%E1%BB%87t_s%C4%A9_Tr%C6%B0%E1%BB%9Dng_S%C6%A1n.JPG",
    license: "CC BY-SA 3.0",
    terms: "https://creativecommons.org/licenses/by-sa/3.0/",
  },
  {
    path: "/rung-sac.jpg",
    place: "Nghĩa trang liệt sĩ Rừng Sác, Cần Giờ",
    year: "2012",
    credit: "Huy Phương",
    alt: "Các hàng mộ trên thảm cỏ tại nghĩa trang Rừng Sác",
    source:
      "https://commons.wikimedia.org/wiki/File%3ANgh%C4%A9a_trang_li%E1%BB%87t_s%C4%A9_R%E1%BB%ABng_S%C3%A1c.jpg",
    license: "Phạm vi công cộng",
    terms:
      "https://commons.wikimedia.org/wiki/File%3ANgh%C4%A9a_trang_li%E1%BB%87t_s%C4%A9_R%E1%BB%ABng_S%C3%A1c.jpg#Licensing",
  },
];
export function MemoryPhotos() {
  const [index, show] = useState(0);
  const current = photos[index];
  return (
    <figure className="photograph" aria-label="Ảnh tư liệu">
      <img
        key={current.path}
        src={current.path}
        alt={current.alt}
        width="1280"
        height="960"
        fetchPriority="high"
      />
      <figcaption>
        <div aria-live="polite" aria-atomic="true">
          <strong>
            {current.place}, {current.year}
          </strong>
          <small>
            Ảnh <a href={current.source}>{current.credit}</a> ·{" "}
            <a href={current.terms}>{current.license}</a>
          </small>
        </div>
        <div className="turn-page">
          <button
            aria-label="Ảnh trước"
            onClick={() => show((index + photos.length - 1) % photos.length)}
          >
            <ArrowLeft size={19} />
          </button>
          <span>
            {index + 1} / {photos.length}
          </span>
          <button
            aria-label="Ảnh sau"
            onClick={() => show((index + 1) % photos.length)}
          >
            <ArrowRight size={19} />
          </button>
        </div>
      </figcaption>
    </figure>
  );
}

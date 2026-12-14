import {
  ArrowUpRight,
  Headphones,
  MailOpen,
  Smartphone,
  ChevronDown,
} from "lucide-react";

const sms =
  "https://congan.khanhhoa.gov.vn/vi/trien-khai-nhan-tin-den-thue-bao-di-dong-chung-tay-cung-cap-thong-tin-ve-liet-si-va-mo-liet-si";
const vneid =
  "https://bocongan.gov.vn/hoi-dap/chi-tiet-cau-hoi/0b98d8c7-880b-4a9f-bb78-6de6ff509ff7?page=%2F";
const campaign =
  "https://baochinhphu.vn/chu-de/chien-dich-500-ngay-dem-tim-kiem-quy-tap-va-xac-dinh-danh-tinh-hai-cot-liet-si-291.htm";
const channels = [
  {
    icon: Headphones,
    name: "Tổng đài miễn phí",
    body: "Cung cấp thông tin về liệt sĩ, mộ liệt sĩ hoặc nơi an táng.",
    link: sms,
    label: "Xem thông tin tổng đài",
  },
  {
    icon: MailOpen,
    name: "Gửi thư hoặc đến trực tiếp",
    body: "165 Xã Đàn, phường Đống Đa, Hà Nội. Xem hướng dẫn trước khi gửi tư liệu.",
    link: sms,
    label: "Xem nơi tiếp nhận",
  },
  {
    icon: Smartphone,
    name: "Kết nối qua VNeID",
    body: "Thân nhân mở mục Dịch vụ khác, chọn Kết nối thân nhân liệt sĩ.",
    link: vneid,
    label: "Hướng dẫn của Bộ Công an",
  },
];
const notices = [
  [
    "09/12/2026",
    "Báo Điện tử Chính phủ",
    "Sơ kết chiến dịch 500 ngày đêm, tập trung xác định danh tính liệt sĩ trước 27/7/2027",
    "https://baochinhphu.vn/quyet-tam-hoan-thanh-vuot-cac-muc-tieu-chien-dich-500-ngay-dem-truoc-27-7-2027-tao-dot-pha-xac-dinh-danh-tinh-liet-si-102261209133245769.htm",
  ],
  [
    "26/11/2026",
    "Bộ Quốc phòng",
    "Thông tư 205/2026/TT-BQP về quy trình và định mức kinh tế – kỹ thuật xác định danh tính hài cốt liệt sĩ còn thiếu thông tin",
    "https://vanban.chinhphu.vn/?classid=1&docid=220416&pageid=27160&typegroupid=6",
    "Có hiệu lực từ 01/01/2027",
  ],
  [
    "24/11/2026",
    "Văn phòng Chính phủ",
    "Công văn 12126/VPCP-KGVX về triển khai hệ thống giám định ADN và phối hợp thông báo kết quả đối khớp",
    "https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/11/12126_vpcp-kgvx_24112026_1-signed.signed.pdf",
  ],
  [
    "31/05/2026",
    "Ban Chỉ đạo quốc gia",
    "Quyết định 51/QĐ-BCĐQG về phối hợp xác định danh tính hài cốt liệt sĩ bằng giám định ADN",
    "https://datafiles.chinhphu.vn/cpp/files/vbpq/2026/6/51-bcd.signed.pdf",
  ],
  [
    "04/04/2026",
    "Văn phòng Chính phủ",
    "Thông báo 173/TB-VPCP về công tác tìm kiếm, quy tập và xác định danh tính hài cốt liệt sĩ",
    "https://vanban.chinhphu.vn/?docid=217517&orggroupid=2&pageid=27160",
  ],
];
const guide = [
  [
    "Tôi nhận tin nhắn từ BCD QUOCGIA, cần làm gì?",
    <>
      Nếu có manh mối, hãy ghi lại địa danh, thời điểm và nguồn thông tin. Gọi{" "}
      <a href="tel:18008022">1800 8022</a> hoặc liên hệ theo{" "}
      <a href={sms}>thông báo về tin nhắn BCD QUOCGIA</a>. Không nhập mật khẩu,
      mã OTP hay dữ liệu thật trên trang đồ án.
    </>,
  ],
  [
    "Tôi là thân nhân, có thể nhờ ai hỗ trợ?",
    <>
      Dùng tiện ích trên VNeID hoặc liên hệ Công an cấp xã nơi thân nhân đang
      hưởng trợ cấp liệt sĩ thường trú theo{" "}
      <a href={vneid}>hướng dẫn của Bộ Công an</a>. Tài khoản Về Nhà chỉ xem
      được hồ sơ mô phỏng đã cấp quyền.
    </>,
  ],
  [
    "Kết quả đối khớp ADN có xác định được danh tính ngay không?",
    <>
      Còn cần văn bản kết luận, xác minh và quyết định của cơ quan có thẩm
      quyền.{" "}
      <a href="https://chinhphu.vn/?docid=218305&pageid=27160">
        Xem quy trình phối hợp theo Quyết định 51
      </a>
      . Về Nhà chỉ minh họa các mốc văn bản, không tiếp nhận mẫu hay phân tích
      dữ liệu di truyền.
    </>,
  ],
  [
    "Bản thử nghiệm lưu thông tin gì?",
    <>
      Tài khoản, hồ sơ, lịch sử xử lý và tệp được lưu trên máy chạy đồ án cho
      đến khi người vận hành dọn dữ liệu. Chỉ nhập dữ liệu giả lập, không tải
      tài liệu mật. Cán bộ có thể đọc hồ sơ. Thân nhân chỉ xem phần được chia
      sẻ. Người phục dựng chỉ nhận ảnh được giao. Tác vụ AI dùng tư liệu được
      cán bộ chọn. Nếu gửi nhầm, dừng chia sẻ và báo ngay cho người quản lý bản
      thử nghiệm.
    </>,
  ],
  [
    "Tôi có thể thử những gì trong bản đồ án?",
    <>
      Dùng tài khoản được cấp để gửi tin giả lập, xem phản hồi, xin quyền theo
      dõi, giao việc tình nguyện hoặc duyệt từng phiên bản ảnh phục dựng. Mọi
      thao tác chỉ diễn ra trong bản thử nghiệm và không chuyển đến cơ quan nhà
      nước.
    </>,
  ],
] as const;
export function Official() {
  return (
    <div className="official">
      <section id="tiep-nhan" className="channels">
        <p className="eyebrow dark">
          <span />
          Thông tin chính thức
        </p>
        <h2>Kênh tiếp nhận thông tin</h2>
        <div className="channel-grid">
          {channels.map(({ icon: Icon, name, body, link, label }, i) => (
            <article key={name}>
              <div className="channel-icon">
                <Icon size={25} strokeWidth={1.7} />
              </div>
              <h3>{name}</h3>
              <p>
                {i === 0 && (
                  <>
                    <a href="tel:18008022">1800 8022</a> ·{" "}
                  </>
                )}
                {body}
              </p>
              <a className="source" href={link}>
                {label} <ArrowUpRight size={16} />
              </a>
            </article>
          ))}
        </div>
      </section>
      <section id="thong-bao" className="news">
        <div>
          <p className="eyebrow dark">
            <span />
            Nguồn nhà nước
          </p>
          <h2>Tin và văn bản</h2>
          <p>
            Tuyển chọn thủ công, đối chiếu ngày 14/12/2026. Mở nguồn gốc để kiểm
            tra cập nhật mới.
          </p>
          <a className="source" href={campaign}>
            Theo dõi chuyên đề Chính phủ <ArrowUpRight size={17} />
          </a>
        </div>
        <div>
          {notices.map(([date, agency, title, href, flag]) => (
            <a className="news-row" key={href} href={href}>
              <small>
                {date} · {agency}
              </small>
              <strong>{title}</strong>
              {flag && <span>{flag}</span>}
              <ArrowUpRight size={21} />
            </a>
          ))}
        </div>
      </section>
      <section className="news answers" id="huong-dan">
        <div>
          <p className="eyebrow dark">
            <span />
            Hướng dẫn
          </p>
          <h2>Câu hỏi thường gặp</h2>
        </div>
        <div>
          {guide.map(([q, answer]) => (
            <details key={q}>
              <summary>
                {q}
                <ChevronDown size={19} />
              </summary>
              <p>{answer}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

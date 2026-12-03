## 03.12.2026 - V1.5.0
- Gán lớp thép tự động cho S21 (file "32R..."): tab "Gán lớp", ghi IFC có Ctrl+Z.
- Gán lớp: tự đoán kiểu bản vẽ khi mở file; chọn kiểu 2 cột, cố định phần trên nút Gán.
- Gán lớp: danh sách Lệch Pos theo quy tắc Pos.
- Gán lớp: vùng bậc cao độ và vùng xiên (thép xiên, cây bẻ theo bậc, thanh X trên dốc).
- Gán lớp: thép U/C ghi "zwischen Lagen a.-b.oben Lage" theo thanh tì vào.
- Gán lớp: con kê lấy lớp kế tiếp của thanh nó tì, tính cả M.-E.
- Gán lớp: bản rand nhận loại theo hình dạng + đường kính, không theo tên Allplan.
- Gán lớp: cây rand ghi Randstahlbew; cùng đường kính với lớp nó móc thì là Rundstahlbew.
- Gán lớp: thanh ngang rải đứng ở mép chéo mặt trên ghi Rundstahlbew.oberste.
- Gán lớp: thép chờ vẽ chung bản rand được nhận ra; thép chờ không đầu nối ghi angeschweißt.
- Gán lớp: thép chờ nằm ngang trong lớp ghi thêm lớp + phương.
- Gán lớp: coupler/muffen/MBT luôn lấy tên thanh chủ.
- Gán lớp: tên lạ coi như tên trống; học tên gán tay không đổi thanh đã có lớp.
- Nạp IFC: timeline công đoạn theo từng file, có % và nút Hủy.
- Lưu và Gộp IFC: cùng timeline; Lưu với nhiều file thì lưu mỗi file riêng.
- Nút Mở IFC chọn được nhiều file một lần.
- Tài liệu: quycach-lage.md (nguyên lý lớp, Pos cho member) và logic-gan-lop.md (logic app).
- Segment (phân đoạn lắp thép): quycach-secment.md (quy cách) và nghiencuu-segment.md (logic, kết quả 12 block, ca lệch); script scripts/segment/.
- Bản PDF quycach-lage.pdf (sơ đồ mermaid đã vẽ sẵn).
- Video hướng dẫn quy cách lớp thép S21: public/video-S21-tenlopthep/ (lồng tiếng, phụ đề, 18 cảnh; chân chó, giằng chéo, thép U, thép chịu cắt vẽ theo detail).
- Logo: thêm bản SVG tĩnh public/app-logo.svg.
- ROADMAP: mở rộng mục tour hướng dẫn ban đầu.

## 01.12.2026 - V1.4.0
- Tab Nhóm: sắp nhóm theo tên tự nhiên; tiêu đề nhóm dính khi cuộn.
- Logo: component dùng chung `<app-logo>`, rê chuột hiện mã phiên bản.
- Giao diện: gom tab panel trái thành 3 nhóm, điều khiển dùng chung, màu theo nghĩa, chữ tối thiểu 11px.
- Logo app mới (khối hộp isometric theo màu công ty).
- history-log: gắn mã phiên bản semver cạnh ngày.
- Trang giới thiệu: ẩn nút chuyển slide ↔ video.

## 26.11.2026 - V1.3.1
- tài liệu giới thiệu lãnh đạo (public/slide-gioithieu, public/video-gioithieu): slide 9 trang VI/EN/DE; video ~3 phút, 12 cảnh, lồng tiếng + phụ đề, nút VI/EN/DE; ảnh chụp app tự động bằng puppeteer-core
- so-sanh-ifc-viewer.html: thêm coupler / đầu ren và hình thức ghi không tốn phí license

## 25.11.2026 - V1.3.0
- liên kết thép (coupler, đầu ren, TTP, MBT...; src/ifc/rebar-connections.js): nhận diện thuần hình học vì IFC Allplan không có quan hệ nối; tìm thép chủ bằng tia cắt ngang (sửa sót khi thanh song song trục, quạt tia lệch 7,5°); file mẫu 32R-08290: 1705 đầu ren, 1562 coupler nối 2 thanh, 132 coupler chờ, không liên kết nào thiếu thép chủ
- liên kết xuất trùng (khác GlobalId, trùng khít): chỉ giữ một bản khi nạp, bản sao bỏ theo khi xuất IFC (file mẫu 7299 → 3900 cấu kiện)
- panel thuộc tính, mục "Liên kết thép" (src/ui/connection-info.js): liệt kê thép ↔ liên kết, lý do bị loại, rê/click/zoom tô sáng đúng thanh
- clash: bỏ qua cặp liên kết ↔ thép chủ và liên kết cùng mối nối; thép trùng lặp (≥ 90%) xếp đầu, ghi "Trùng lặp x%"; nhãn ghi Pos + Ø thép chủ và mã liên kết; đóng nắp ống thép trước CSG
- hoàn tác / làm lại (Ctrl+Z/Y, Ctrl+Shift+Z; src/core/history.js): phủ attribute, Pset, transport, thông tin dự án, xóa/khôi phục; bộ đếm trên nút Lưu tính theo thao tác
- tab Thống kê (src/ifc/bar-schedule.js): gom thép theo Pos + Ø, chiều dài, khối lượng, xuất CSV/Excel; đang ẩn bằng cờ SHOW_BAR_SCHEDULE_TAB vì kết quả chưa chính xác
- clash đỡ lag: gộp đường bao và khối va chạm thành ít mesh/LineSegments; view va chạm: chọn khối để xem nhãn A/B, vẽ một lớp, màu dễ nhìn, tùy chọn ẩn thép không va chạm, nút Tắt/Hiện view và Hủy kết quả có xác nhận
- phím C không còn bật CropBox khi bấm Ctrl+C
- tab Nhóm: chuột phải tiêu đề tab > Áp dụng màu của tab (src/ifc/color-scheme.js), chỉ đổi màu hiển thị
- viền cấu kiện: ngưỡng góc mặc định 24° → 8°; tab Hiển thị có 2 thanh kéo 1°–45° (viền nếp gấp, bắt cạnh khi đo)
- xuất IFC (Chia tách, Lưu file): xóa cấu kiện kèm toàn bộ dữ liệu chỉ thuộc về nó (src/ifc/ifc-prune.js), không còn rác mồ côi (thử: 57 MB → 14 KB)
- rê chuột/zoom đỡ lag: không dò hover khi đang giữ nút chuột hoặc ngay sau khi zoom

## 20.11.2026 - V1.2.0
- hệ trục: mọi tọa độ hiển thị/nhập theo X, Y, Z-up, mét, tọa độ dự án (src/core/coords.js); sửa gizmo View Cube
- đo đạc: tọa độ P1/P2 theo tọa độ dự án; gợi ý điểm vuông góc khi chọn điểm 2
- transport: áp riêng cho từng file đang mở lúc bấm, nhập theo hệ IFC (cm, độ); sửa lỗi lưu IFC sai trục; profile mẫu "Allplan 👉🏻 S21"
- panel thuộc tính và thông tin dự án hiện tọa độ tâm/min/max theo hệ dự án
- giao diện: component number-field cho ô nhập số; nút kiểu 3D (src/ui/button-style.js); View Cube chuyển sang góc trên trái
- chọn khung kéo xét đỉnh/tam giác thật thay vì hộp bao
- sửa giá trị Pset (chuột phải > Sửa giá trị, src/ifc/pset-edit.js), tách bản sao khi dùng chung với cấu kiện không chọn
- "Chỉ hiện tương tự" ẩn/hiện qua manuallyHiddenExpressIDs
- chọn nhiều cấu kiện nhanh hơn (Set, BatchedMesh, viền gộp)

## 19.11.2026 - V1.1.0
- thêm file IFC trùng tên file đang mở: hỏi có mở tiếp không
- panel phải hiển thị và sửa thông tin cấp dự án (src/ifc/project-info.js)
- đổi tab "Xuất" thành "Chia tách" (EN: Split)
- tab Đo đạc (phím D): click 2 điểm, nhãn cm/m, bắt cạnh/góc/vuông góc/bề mặt (src/dimension/dimension.js)
- viền mép: thêm đường giao giữa các cấu kiện (src/scene/intersections.js)
- thanh trạng thái đổi chữ + màu theo chế độ (đo đạc, clash)
- xoay view bằng chuột trái quanh điểm click trên mesh; header bỏ nút Viền mép, thêm [D]Measure
- lưu màu nền sáng/tối vào localStorage; đồng bộ ẩn/hiện nhóm với bộ đếm "Ẩn"
- đa ngôn ngữ VI/EN (src/i18n/en.js, chuỗi tiếng Việt là khóa gốc); Việt hóa các nhãn còn tiếng Anh

## 18.11.2026 - V1.0.0
- check clash

## chưa làm
- Pset gắn qua kiểu cấu kiện (IfcTypeObject.HasPropertySets) chưa đọc/sửa được
- xoay cropbox
- restore all trong mục remove
- thêm tùy chọn để làm 1 tour hướng dẫn từng chức năng trong web
- fix lag với các dự án file nặng như BON
- push thông báo
- fix trang start ko thấy các dòng []{} pannel html thuần
- thêm nút để dẫn tới trang tổng hợp idea, feedback
- gợi ý 1 style đem lại iconic cho web công ty
- từ web tạo 1 bộ rule style cho các class, visual-direction.md

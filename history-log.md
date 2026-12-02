## 02.12.2026 - V1.5.0
- Gán lớp thép: tính lớp vùng bậc cao độ (thép bẻ xiên) theo chồng thanh dọc pháp tuyến mặt dốc, neo số theo điểm tiếp xúc với lớp phẳng; C-West C1 BW03 hết thanh "Bereich mit Höhensprung".
- Gán lớp thép: nhận thêm thép U dạng cũ tên "C60", "C65", "C100" (gán "zwischen Lagen a.-b.L"); vùng bậc: các đoạn cùng phương nối đầu đường tim (≤ 5 mm) hoặc cùng thực thể thành một chuỗi, lấy lớp theo cây bẻ có thân xiên móc vào lớp (C-West: 1222 → 1221 → 1224 lớp 18; 1226 → 1221 → 1229 lớp 22).
- Gán lớp thép: thanh phương X trên mặt dốc lấy lớp theo các lớp Y đã chốt (tì lớp Y n từ phía trong là n+1, phía ngoài là n-1); thanh phẳng chạm cây xiên hoặc cây bẻ thân xiên đều tính là thanh mặt dốc. C-West: 63/63 thanh X nằm đúng giữa hai lớp Y.
- Gán lớp thép: thép hình C/U nhận theo hình học (proxy dài nằm ngang, cao 30-120 mm) kể cả khi Allplan đặt tên thép (C-West BW03 #308447, #310431), ghi `zwischen Lagen a.-b.L`; lớp a, b lấy theo thanh thật sự tì vào mặt trên/dưới (đúng cả ở mặt dốc, kê dưới `oberste Lage` thì lớp trên = lớp dưới - 2), không có mới lấy theo cao độ Z.
- Gán lớp thép: thanh bẻ (L/C) tên trống có đầu bẻ móc vào lớp được gán `Rundstahlbew` theo lớp của đoạn bẻ (C-West BW03 Pos 1209-1211, 1238), như thanh phẳng tên trống.
- Gán lớp thép (Platte B1): thép chính bẻ theo bậc (đoạn ngang ≥ 1,5 m rồi bẻ xiên) được dùng để lập bảng lớp theo đoạn ngang, đoạn xiên làm mặt dốc để đánh số thanh X trên dốc; tên `Rundstahlbew.oberste Lage, …` được giữ nguyên như `oberste Lage`.
- Nút Mở IFC chọn được nhiều file một lần: file đầu thay mô hình hiện tại, các file còn lại mở chung.
- Gán lớp thép (bước 2): tab "Gán lớp" trong nhóm Kiểm tra, chỉ hiện khi mở file "32R..." (dự án S21): chọn kiểu bản vẽ từng file, công tắc ghi đè, Phân tích theo lát thời gian, danh sách kết quả ngay trong tab (Sẽ gán / Ghi đè sai / Không xác định / Giữ nguyên), click dòng để chọn và zoom trên 3D. Module tự nhận hệ trục bản (lớp 0 là Y).
- Gán lớp thép: thanh phẳng không trùng cao độ lớp nào nhưng nằm giữa hai lớp vuông góc n-1 và n+1 được nhận là lớp n (Pos 511 ở BW33); thanh tì sát một lớp vuông góc n nhận lớp n+1 (phía trong) hoặc n-1 (phía ngoài) (Pos 1509 ở C-West BW02, lớp 32 vùng dày); thanh phẳng Schub giữ tiền tố Schub.
- Gán lớp thép (bước 3): nút "Gán N đối tượng vào IFC" ghi Name mới và Description "Lage unbekannt - ..." cho thanh không xác định, một mục hoàn tác (Ctrl+Z/Y), bật nút lưu IFC.
- Gán lớp thép (bước 1): thêm module src/ifc/rebar-layers.js (tính lớp, phương, thép U, con kê, M.-E., thép chờ, proxy theo thanh chủ, đồng bộ tên gán tay) và scripts/check-rebar-layers.mjs; chưa có giao diện.
- Logo: xuất bản SVG tĩnh public/app-logo.svg (cùng hình với component <app-logo>), dùng được ngoài app.
- Tài liệu: thêm quycach-lage.md, tổng hợp quy cách nhận diện số lớp thép, Pos và thép U từ 4 bản vẽ detail (bản nháp; đã cập nhật theo giải đáp: M.-E., chiều cao U, số lớp theo dải cao độ, thép lưới N94; thêm mục format Name khảo sát từ 4 file IFC mẫu; viết lại gọn thành tài liệu đầy đủ: quy luật lớp, Pos, U, lưới N94, bản rand, format Name đích, giao diện tab gán lớp tự động, nhận diện loại thép bằng hình học; thêm mục 12 kết quả phân tích IFC BW31-BW34 và PDF: hệ trục bản xoay ≈ 24,5°, bảng Z các lớp, M.-E. = lớp kế tiếp, quy tắc thép chờ; thêm mục 12.6 trường hợp C-West C1 có vùng bậc cao độ và thanh xiên, chốt thép chờ chỉ ghi Anschlussbewehrung, M.-E. là lớp 17; thêm mục 7.1/7.2: thép đứng ghi lớp theo đầu bẻ ngang, bản rand là BW33, thép rand vẽ cả trong BW31; thêm mục 13: kiểm chứng logic hình dạng thanh, xử lý theo thực thể, dung sai đoạn bẻ, yêu cầu hiệu năng; chốt khuôn Name hai lớp, thanh đứng nối coupler không ghi lớp, tab chỉ hiện với file tên bắt đầu 32R/dự án S21; thống nhất phần phương mọi loại là " - X-Richtung", thanh nối coupler chỉ ghi tiền tố loại; chốt combobox có "Cả trên và dưới", khuôn Name hai lớp theo loại, Auskreuzungsbewehrung chỉ cần tự nhận diện; thêm mục 14: proxy lấy Name của thanh chủ, tên gán tay học bằng hình học để đồng bộ, TTS/N mm bắt buộc đổi, con kê lấy lớp kế hai đầu và ghi đè số cũ, lưới N94).
- ROADMAP: mở rộng mục tour hướng dẫn ban đầu (chọn người mới bắt đầu / hướng dẫn từng chức năng / bỏ qua hết).

## 01.12.2026 - V1.4.0
- Tab Nhóm: nhóm theo Pos / ObjType / IFC Type sắp theo tên tự nhiên (Segmente 08, 09, 10, 11) thay vì theo số lượng; nhóm thép vẫn lên trước, nhóm "Chưa có ObjectType" xuống cuối.
- Logo: tách thành component dùng chung `<app-logo>` (src/ui/app-logo.js), panel giới thiệu dùng cùng logo với header; rê chuột vào logo hiện mã phiên bản mới nhất, đọc từ tiêu đề history-log.md lúc build (APP_VERSION trong constants.js).
- history-log: gắn mã phiên bản semver cạnh ngày (quy tắc mới trong ~/.claude/skills/RULES.md), tính lùi từ V1.0.0 ngày 18.11.2026.
- Tab Nhóm: tiêu đề nhóm dính ở đầu danh sách (sticky) khi cuộn giữa nhóm dài, sang nhóm dưới thì tiêu đề nhóm dưới thay chỗ; tự cuộn tới cấu kiện đang chọn tính cả chiều cao tiêu đề dính.
- Giao diện (theo đánh giá impeccable, 3 nhóm P1 + polish: panel trái/phải nền đặc, nút Persp/Ortho ở thanh trạng thái màu trung tính, viền focus bàn phím cho điều khiển mới, màn hẹp ẩn chữ tiêu đề và nhãn Mở IFC; thẻ nhóm và thẻ danh sách các tab nền slate-800 viền slate-700 để không chìm vào nền panel): chữ tối thiểu 11px, chữ phụ slate-400, nút Lưu emerald-700, bỏ ép chữ hoa ở nút 3D, tiêu đề mục panel h3 -> h2; panel trái gom 9 tab thành 3 nhóm Xem / Kiểm tra / File (tab con bên dưới); tab Hiển thị thành các mục gập được (Viền nếp gấp, Ánh sáng đóng sẵn), bỏ hộp quảng cáo/mẹo; công tắc, nút chọn dùng chung `.ui-toggle`/`.ui-seg`, màu theo nghĩa (bỏ #90EE90 và màu riêng từng tab); nút nền sáng/tối dùng icon thay emoji; sửa gợi ý chuột "Dịch: Phải" -> "Pan: Phải".
- Logo app (header): thay icon cube trên nền cam-xanh bằng SVG khối hộp isometric, 3 mặt phối màu theo logo công ty (trắng/xanh nhạt/xanh đậm); mặt trái + phải chia dải cung tròn đồng tâm ở góc dưới, đậm dần về góc.
- trang giới thiệu: ẩn nút chuyển qua lại slide ↔ video (link đã trỏ thẳng tới index.html; CloudFront trên AWS không tự nối index.html cho thư mục con)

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

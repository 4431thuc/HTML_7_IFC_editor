# Nghiên cứu tự gán segment (phân đoạn lắp thép)

Ghi chép để quay lại làm tiếp. Lần làm gần nhất: 03.12.2026.

- Quy cách đã thống nhất với người làm bản vẽ, kèm số liệu chi tiết: [quycach-secment.md](quycach-secment.md).
- File này tóm logic, cách chạy lại và danh sách ca lệch còn lại.

**Trạng thái:** thuật toán chạy trên 12 block. Không tính các lỗi file đã xác nhận, kết quả khớp 97–99,9% so với segment đang ghi trong IFC. Chưa đưa vào app.

## 1. Quy cách (đã chốt)

1. **Segment là đợt lắp thép.**
   - Thứ tự do công trình cho trước, theo một hướng cố định của từng block (từ trái sang hoặc từ dưới lên).
   - Ghi ở **ObjectType** của cấu kiện, dạng `Segmente 01`.
2. **Segment là các dải song song trên mặt bằng.**
   - Dải cắt vuông góc với thép chính nối bằng coupler Ancon TT.
   - Dải không chia theo chiều cao.
3. **Bề rộng dải:** phần lớn 62,5 cm (bằng chiều dài một đoạn thép giữa hai coupler). Dải hẹp vẫn là segment riêng, ví dụ C1 Segmente 10 rộng 36 cm, A3 và A6 có dải 42 cm. C1 dùng dải 50 cm.
4. **Dải mép gộp vào dải kề** khi gần như không có thanh chạy dọc dải.
   - Đây là đoạn thép cấy/neo vào tường, ví dụ C1 Pos 1007 cấy vào West wand thuộc Segmente 01.
5. **Chi tiết Ancon TT ở ranh giới**, nhận qua Pset `ArticleNumber`:
   - TTS (`TTS28`…) và TTP thuộc **segment lắp trước**.
   - Đầu ren L0 (`280GL`…) và thanh mang nó thuộc **segment lắp sau**.
6. **Cấu kiện nằm trên nhiều dải** lấy **segment lắp trước**. Áp dụng cho mọi loại (Schub, Rand, Auskreuzung, U Profile, thép chờ, thép cấy…), trừ đầu ren GL theo mục 5.
7. **Thép đứng** (Schub…) cùng coupler và đầu ren của nó, nếu nằm gọn trong một dải trên mặt bằng, thì thuộc dải đó.
8. **Coi là lỗi file, không dùng làm đáp án:**
   - cấu kiện không có segment;
   - số ngoài dãy (B1 `Segmente 6`, `Segmente 9`; A6 `Segmente 3`…`9` ghi 1 chữ số);
   - TTS hoặc U Profile ghi segment lắp sau;
   - C2: GL ở ranh giới 1|2 ghi 01;
   - C3: dải cuối ghi 04;
   - C1: toàn bộ BW02.

## 2. Thuật toán (bản đang thử, `scripts/segment/autoseg.py`)

Đầu vào là mỗi geometry của cấu kiện, quy về hộp bao trong frame lớp thép. Frame xoay 112,7° (cùng frame với phần gán lớp): U là phương X của lớp, V là phương Y.

1. **Phương chia dải.** Với từng trục U và V:
   - Lấy các thanh thép dài (> 10 cm, dài gấp 3 lần chiều ngang).
   - Đếm đầu thanh theo lưới 1 cm. Một vạch được tính điểm bằng min(số thanh kết thúc, số thanh bắt đầu) trong khoảng ±2 cm.
   - Giữ vạch có điểm ≥ max(10, 15% vạch mạnh nhất). Hai vạch cách nhau dưới 20 cm thì giữ vạch mạnh hơn.
   - Chọn trục có tổng điểm lớn hơn.
2. **Gộp dải mép.** Dải đầu hoặc cuối có số thanh chạy dọc dải (> 30 cm) dưới 40% dải kề thì bỏ ranh giới đó.
   - Không dùng bề rộng: thép nối sang block khác thò ra ngoài mép.
   - Không dùng số coupler: block hình tam giác có ranh giới thật ít coupler.
3. **Hướng đánh số.** Ở mỗi ranh giới, so vị trí trung bình của GL và của TTS (trong ±5 cm). Phía có GL là phía lắp sau. Bỏ phiếu trên mọi ranh giới; 12/12 block cho kết quả nhất quán.
4. **Ranh giới cục bộ theo hàng.**
   - Mỗi hàng V (lưới 2 cm) lấy trung vị đầu thanh gần ranh giới chung (±6 cm). Thiếu thì lấy hàng lân cận ±2, nếu vẫn thiếu thì lấy ranh giới chung.
   - Ranh giới thật xê dịch ±2 cm giữa các hàng. Dùng ranh giới trung bình thì thép Schub đứng sát mép bị gán sai, A6 rớt từ 97,9% xuống 95,9%.
5. **Gán.**
   - Tìm các dải mà cấu kiện chạm: lấn vào dải hơn 5 cm (thanh) hoặc 5 mm (proxy).
   - GL lấy số lớn nhất (lắp sau); còn lại lấy số nhỏ nhất (lắp trước).
6. **Ghi vào IFC (chưa làm).** Ghi `Segmente NN` vào ObjectType qua recorder và history như tab Gán lớp. Báo cáo các ca khác giá trị cũ.

## 3. Kết quả trên 12 block (bản nộp mới nhất)

| Block | Thư mục | Phương | Số dải | Khớp |
|---|---|---|---|---|
| A1 | 261029_Platte A1(revise) | U | 6 | 97,2% |
| A2 | 261030_Platte A2(revise) | U | 5 | 99,9% |
| A3 | 261102_Platte A3(revise) | U | 6 | 99,8% |
| A4 | 261103_Platte A4(revise) | V | 11 | 99,9% |
| A5 | 261104_Platte A5(revise) | V | 9 | 99,1% |
| A6 | 261106_Platte A6(revise) | U | 12 | 97,8% |
| B1 | 260917_Platte B1(revise) | U | 4 | 99,8% |
| C1 | 260828_C-West C1(revise) | V | 10 | 99,3% (bỏ BW02) |
| C2 | 260914_C-West C2 (Neu) | U | 5 | 93,5% |
| C3 | 260930_C-West C3 (Neu) | U | 5 | 89,3% |
| C4 | 261006-C-West C4 (Neu) | U | 6 | 93,3% (87% trống) |
| C5 | 261014-C-West C5 (Neu) | U | 5 | 99,8% |

Cột "Khớp" tính cả các lỗi file đã biết là lệch. Sau khi bỏ lỗi file đã biết, mỗi block còn lại (đơn vị: cấu kiện):

| A1 | A2 | A3 | A4 | A5 | A6 | B1 | C1 | C2 | C3 | C4 | C5 | **Tổng** |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 57 | 13 | 17 | 10 | 112 | 135 | 29 | 66 | 41 | 16 | 37 | 12 | **545** |

Tổng số cấu kiện của 12 block là khoảng 150 000.

## 4. Chạy lại

```bash
# 1) dump IFC -> JSON (vài phút cho cả 12 block), chạy trong thư mục tạm
cd <thư mục tạm>
bash <repo>/scripts/segment/dumpall.sh A1 A2 A3 A4 A5 A6 B1 C1 C2 C3 C4 C5
# 2) suy dải + gán + so với file
python <repo>/scripts/segment/autoseg.py A6 10        # in 10 nhóm lệch nhiều nhất
SKIP=BW02 python <repo>/scripts/segment/autoseg.py C1 # bỏ file sai hoàn toàn
python <repo>/scripts/segment/autoseg.py C1 0 MAT     # ma trận dải quy tắc × segment file
python <repo>/scripts/segment/autoseg.py A6 0 OUT     # ghi mis_A6.json (danh sách ca lệch kèm expressID)
```

- Đặt `PYTHONIOENCODING=utf-8` nếu console báo lỗi in tiếng Việt.
- `segdump.mjs` dùng web-ifc trong `node_modules` của dự án. Góc frame đặt bằng biến `ANG` (mặc định 112,7).
- Đường dẫn block nằm trong `dumpall.sh`, trên ổ P: (chỉ đọc).
- Các tùy chọn khác của `autoseg.py`:
  - `CPL`: số coupler ở mỗi ranh giới;
  - `CROSS`: số thanh chạy dọc mỗi dải;
  - `GLJ`, `GLM`: GL/TTS ở ranh giới so với file;
  - `DBG`: điểm của các vạch ranh giới.

## 5. Ca lệch còn lại (chờ người làm bản vẽ xem)

- Bảng chỉ gồm các ca chưa giải thích: đã bỏ các lỗi file ở mục 1.8.
- Mỗi dòng là một nhóm cùng file / loại / tên / cặp số (file ghi → quy tắc ra).
- expressID dùng để tìm cấu kiện trong app (file IFC ghi ở cột "File").
- Nhóm dưới 4 cái được gộp thành một dòng.

| Block | File | Loại | Tên | File ghi | Quy tắc ra | Số lượng | expressID mẫu |
|---|---|---|---|---|---|---|---|
| A1 | BW01 | TTS | TTSN | 01 | 02 | 12 | #37771, #37810, #37849, #37888 |
| A1 | BW01 | GL | N mm | 02 | 05 | 6 | #9644, #9682, #9720, #83773 |
| A1 | BW01 | GL | N mm | 03 | 04 | 6 | #9758, #9796, #9834, #83659 |
| A1 | BW01 | GL | N mm | 04 | 06 | 6 | #10965, #11003, #11041, #84381 |
| A1 | BW01 | TTS | TTSN | 04 | 06 | 6 | #11079, #11118, #11157, #84495 |
| A1 | BW03 | proxy | U Profile | 01 | 02 | 5 | #154990, #155032, #155074, #155116 |
| A1 | BW01 | GL | N mm | 02 | 06 | 4 | #9568, #9606, #83887, #83925 |
| A1 | BW02 | bar | Schubb.unten N.Lage-oben N.Lage-Richtung | 05 | 06 | 4 | #19702, #19764, #19826, #19888 |
| A1 | BW02 | bar | Schubb.unten N.Lage-oben N.Lage-Richtung | 04 | 05 | 4 | #20198, #20260, #20322, #20384 |
| A1 | | | (các nhóm < 4 cái) | | | 4 | |
| A2 | | | (các nhóm < 4 cái) | | | 13 | |
| A3 | BW14 | bar | Schubb.unten N.Lage-oben N.Lage-Richtung | 02 | 03 | 4 | #49843, #49905, #74471, #74533 |
| A3 | BW14 | bar | Schubb.unten N.Lage-oben N.Lage-Richtung | 03 | 04 | 4 | #73217, #73279, #73465, #73527 |
| A3 | BW14 | bar | Schubb.unten N.Lage-oben N.Lage-Richtung | 01 | 02 | 4 | #74223, #74285, #74347, #74409 |
| A3 | | | (các nhóm < 4 cái) | | | 5 | |
| A4 | BW21 | GL | N mm | 06 | 07 | 8 | #273550, #273587, #273624, #273661 |
| A4 | | | (các nhóm < 4 cái) | | | 2 | |
| A5 | BW26 | proxy | Schubb.oben N.Lage-Richtung Y | 06 | 05 | 30 | #11508, #11546, #11584, #11622 |
| A5 | BW26 | proxy | Schubb.oben N.Lage-Richtung Y | 05 | 04 | 24 | #15118, #15156, #15194, #15232 |
| A5 | BW26 | GL | Schubb.unten N.Lage-Richtung X | 06 | 07 | 13 | #22891, #23081, #23651, #24867 |
| A5 | BW26 | TTS | Schubb.unten N.Lage-Richtung X | 06 | 07 | 8 | #19685, #20314, #53079, #53384 |
| A5 | BW26 | bar | Auskreuzungsbewehrung | 09 | 08 | 6 | #69432, #69466, #69500, #69534 |
| A5 | BW26 | GL | Montageeisen.oben N.Lage - Richtung Y | 08 | 07 | 6 | #1298, #1818, #1929, #80974 |
| A5 | BW26 | bar | Schubb.oben N.Lage-Richtung X | 06 | 07 | 5 | #50092, #50357, #51099, #51523 |
| A5 | | | (các nhóm < 4 cái) | | | 20 | |
| A6 | BW33 | GL | Randbewehrung | 01 | 02 | 16 | #57070, #57145, #57220, #57603 |
| A6 | BW33 | TTS | Randbewehrung | 01 | 02 | 14 | #57032, #57107, #57182, #57948 |
| A6 | BW31 | GL | Rundstahlbew.unten N.Lage - Richtung X | 04 | 05 | 10 | #293784, #293821, #293858, #293895 |
| A6 | BW31 | bar | Rundstahlbew.unten N.Lage - Y-Richtung | 11 | 12 | 9 | #148503, #148546, #148589, #155100 |
| A6 | BW33 | bar | Auskreuzungsbewehrung | 12 | 11 | 8 | #90009, #90044, #90219, #90254 |
| A6 | BW33 | GL | Montageeisen.oben N.Lage - Richtung X | 08 | 09 | 8 | #23840, #24290, #24590, #25189 |
| A6 | BW32 | bar | Rundstahlbew.obere N.Lage - Richtung X | 06 | 09 | 5 | #213503, #213574, #213624, #213674 |
| A6 | BW31 | bar | Rundstahlbew.unten N.Lage - X-Richtung | 03 | 02 | 4 | #276327, #276361, #276431, #276502 |
| A6 | BW32 | bar | Rundstahlbew.oben N.Lage - Y-Richtung | 11 | 12 | 4 | #421050, #421764, #422478, #423637 |
| A6 | BW33 | TTS | Rundstahlbew.oben N.Lage - UNKNOWN | 03 | 02 | 4 | #57831, #57870, #176648, #176687 |
| A6 | | | (các nhóm < 4 cái) | | | 53 | |
| B1 | BW03 | TTS | Rundstahlbew.oben N.Lage - X-Richtung | 01 | 02 | 7 | #338277, #338311, #338345, #338379 |
| B1 | BW03 | TTS | Rundstahlbew.oben N.Lage - X-Richtung | 04 | 02 | 7 | #339133, #339169, #339205, #339241 |
| B1 | BW04 | bar | Anschlussbewehrung | 03 | 04 | 5 | #8174, #16623, #21120, #22421 |
| B1 | | | (các nhóm < 4 cái) | | | 10 | |
| C1 | BW05 | bar | Anschlussbewehrung | 03 | 01 | 18 | #17531, #17603, #17675, #17747 |
| C1 | BW03 | bar | Rundstahlbew.oben N.Lage - X-Richtung | 05 | 03 | 11 | #154024, #158868, #158968, #162934 |
| C1 | BW03 | bar | Rundstahlbew.oben N.Lage - Y-Richtung | 03 | 02 | 9 | #198450, #198500, #198662, #198715 |
| C1 | BW03 | bar | Rundstahlbew.oben N.Lage - X-Richtung | 05 | 02 | 7 | #154074, #159018, #163234, #163284 |
| C1 | BW03 | bar | Rundstahlbew.oben N.Lage - X-Richtung | 05 | 01 | 6 | #154124, #154796, #157910, #163584 |
| C1 | BW03 | bar | Rundstahlbew.oben N.Lage - Y-Richtung | 03 | 01 | 6 | #183563, #183613, #183775, #199381 |
| C1 | BW03 | bar | Rundstahlbew.oben N.Lage - Y-Richtung | 02 | 01 | 4 | #197259, #197421, #197471, #197521 |
| C1 | | | (các nhóm < 4 cái) | | | 5 | |
| C2 | BW12 | proxy | Schubb.unten N.Lage-Richtung X | 03 | 02 | 18 | #18322, #18362, #18478, #18518 |
| C2 | BW12 | GL | Rundstahlbew.oben N.Lage | 03 | 04 | 12 | #1531, #1568, #1864, #1901 |
| C2 | BW12 | TTS | Schubb.unten N.Lage-Richtung X | 04 | 03 | 6 | #11550, #11626, #11664, #22066 |
| C2 | BW12 | bar | Auskreuzungsbewehrung | 01 | 04 | 4 | #27523, #27595, #27667, #27739 |
| C2 | | | (các nhóm < 4 cái) | | | 1 | |
| C3 | BW22 | GL | (trống) | 02 | 03 | 6 | #5066, #5102, #5174, #21466 |
| C3 | BW22 | GL | (trống) | 01 | 02 | 4 | #4562, #4598, #20321, #20357 |
| C3 | BW22 | GL | (trống) | 03 | 04 | 4 | #5726, #5762, #23147, #23183 |
| C3 | | | (các nhóm < 4 cái) | | | 2 | |
| C4 | BW32 | GL | (trống) | 01 | 02 | 8 | #8423, #8459, #8495, #8531 |
| C4 | BW32 | GL | (trống) | 04 | 05 | 8 | #8891, #9107, #9143, #9179 |
| C4 | BW32 | GL | (trống) | 05 | 06 | 8 | #9539, #9755, #9791, #9827 |
| C4 | BW32 | GL | (trống) | 03 | 04 | 8 | #10835, #11051, #11087, #11123 |
| C4 | BW32 | GL | Rundstahlbew.oben N.Lage - X-Richtung | 01 | 02 | 4 | #15932, #15968, #34244, #34280 |
| C4 | | | (các nhóm < 4 cái) | | | 1 | |
| C5 | BW42 | bar | Auskreuzungsbewehrung | 01 | 04 | 6 | #23711, #23747, #23783, #23819 |
| C5 | BW42 | GL | Schubb.oben N.Lage-Richtung X | 01 | 02 | 6 | #10194, #10230, #10266, #22772 |

Nhận xét sơ bộ:
- Nhiều nhóm là thép Schub, Auskreuzung, Rand, Montageeisen và coupler của chúng, lệch 1 dải, đứng sát ranh giới. Có thể quy tắc "chạm dải: lấn > 5 cm / 5 mm" còn chưa đúng với thép đứng.
- A1 BW01 `TTSNN`/`NN mm` lệch 2–4 số: có thể là lỗi file.
- C4 BW32: GL không tên lệch 1 số ở mọi ranh giới, giống lỗi C2.

## 6. Việc tiếp theo

1. Người làm bản vẽ xem bảng mục 5: phân ra lỗi file và quy tắc cần sửa.
2. Chỉnh quy tắc theo kết quả đó, chạy lại 12 block.
3. Đưa vào app:
   - module tính toán thuần, giống `src/ifc/rebar-layers.js`;
   - tab gán segment;
   - ghi ObjectType qua history;
   - báo cáo các cấu kiện khác giá trị cũ.

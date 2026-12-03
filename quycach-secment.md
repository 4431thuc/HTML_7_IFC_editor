# Quy cách segment (phân đoạn lắp thép), bản nháp

Mục đích: tự gán segment cho toàn bộ cấu kiện của một block. File này ghi quy cách đã thống nhất với người làm bản vẽ và những gì đọc được từ dữ liệu; chưa phải thuật toán chốt.

Phân tích chính trên block A6 (`261106_Platte A6(revise)`: BW31 unten, BW32 oben, BW33 rand, BW34 anschluss), đối chiếu thêm A1, B1 (revise) và C-West C2.

## 1. Segment là gì

- Segment là **đợt lắp thép** (Verlegeabschnitt), không phải đợt đổ bê tông.
- Thứ tự segment **do công trình cho trước**, chạy theo một hướng cố định của từng block: từ trái sang hoặc từ dưới lên, tùy block.
- Thứ tự trước/sau đọc được từ **hướng chờ của thép chính**: thanh nào chờ (mang coupler TTS), thanh nào vặn đầu ren vào (mang đầu ren GL).

## 2. Segment nằm ở đâu trong IFC

- Ghi ở thuộc tính **ObjectType** của cấu kiện (`IfcReinforcingBar`, `IfcBuildingElementProxy`), dạng `Segmente 01`, `Segmente 02`… (2 chữ số).
- Không có Pset riêng cho segment.
- Một `IfcReinforcingBar` là một nhóm rải thép (nhiều thanh, nhiều geometry), mang một segment chung.
- A6 có 24 056 cấu kiện:
  - 21 441 có `Segmente NN`;
  - 28 ghi lệch dạng `Segmente 3`…`9`;
  - 2 587 không có segment.
- Mọi block đã nộp từ 04.2026 (A1–A6, B1, C1–C5) đều có segment, nên có sẵn đáp án để kiểm chứng thuật toán. Các sai sót trong file (mục 6) phải loại ra khi so.

## 3. Hình dạng: dải song song

- Segment là các **dải song song, cắt vuông góc với phương thép chính có nối coupler**. Ở A1, C2, A6, B1 đó là phương X của lớp, tức frame của phần gán lớp (~112,7°).
- **Bề rộng dải** phần lớn là **0,625 m**. Số ít dải hẹp hơn, do bề rộng toàn block không chia chẵn. Ví dụ A6: Segmente 12 rộng ~0,42 m, Segmente 01 và 06 rộng ~0,75 m.
- **Ranh giới dải** là chỗ thép chính dừng và nối bằng coupler Ancon TT. Lấy histogram đầu thanh X thì ra các vạch rất rõ.
- Thép phương còn lại chạy dọc trong một dải.

| Block | Segment | Ghi chú |
|---|---|---|
| A1 | 01–06 | dải, đánh số từ mép U lớn |
| C2 | 01–05 | dải, đánh số từ mép U lớn |
| A6 | 01–12 | dải, đánh số từ mép U lớn |
| B1 (revise) | 01–04 | 4 dải; 112 cấu kiện `Segmente 6` và 112 `Segmente 9` là sai sót |

## 4. Coupler Ancon TT ở ranh giới

Nhận loại qua Pset, `ArticleNumber`:

| Bộ phận | ArticleNumber | Số geometry | Thuộc segment |
|---|---|---|---|
| Coupler TTS (ống nối) | `TTS12` … `TTS28` | 1 | **lắp trước**: nằm trên đầu thanh chờ |
| Đầu ren GL | `120GL` … `280GL` | 3 | **lắp sau**, cùng thanh nó gắn vào |
| Thanh mang đầu ren GL | | | lắp sau |

- Theo bảng "Muffen, Muttern, Gewinde" trên bản vẽ:
  - **L0** (`…GL` trong IFC) là đầu ren thường.
  - **TTS** là Schraubmuffe (ống nối ren).
  - **TTP** là Positionsmuffe: ống nối định vị, dùng khi không xoay được thanh, ví dụ chuỗi Pos 1126 (TTS) – 1125 (TTP) – 1123 (L0) ở 1.Lage unten.
  - MBT **ET20** là muffe neo; theo ghi chú bản vẽ có muffe "lose zu liefern" (giao rời).
- A6 có 88 TTP, đều nằm ở ranh giới và đều được ghi segment lắp trước, nên xử lý như TTS.
- ET20 (BW33) nằm trong dải và lấy dải chứa tâm. Riêng 88 ET20 của BW32 không có segment.
- **Suy ra thứ tự từ hình học**: tại mỗi ranh giới, GL nằm lệch về phía thanh lắp sau, còn TTS trùm lên đầu thanh chờ. Vì vậy hướng tăng số segment là hướng từ phía TTS sang phía GL. Ở A6, GL luôn nằm phía U nhỏ, nên số tăng dần về phía U nhỏ.
- Kiểm trên A6, coupler nằm tại ranh giới:
  - TTS: 7 416 đúng, 404 lệch;
  - GL: 6 212 đúng, 458 lệch.
- Các ca lệch đã xem đều là lỗi file. Ví dụ ranh giới 11|12 ở BW31 và 6|7 ở BW32: GL nằm đúng trên thanh lắp sau, nhưng TTS cũng bị ghi segment lắp sau.
- Có khoảng 400 GL trong BW33 tại ranh giới mà không tìm thấy thanh X kề bên. Khả năng là GL nằm trên thép Schub hoặc Rand; khi đó lấy segment của thanh mang GL.

## 5. Quy tắc gán

| Nhóm | Quy tắc | Kiểm trên A6 |
|---|---|---|
| Thép thanh nằm trong một dải | dải chứa nó | 97% gồm cả ca vắt qua (đo theo dải chiếm phần dài nhất) |
| Thanh / nhóm rải vắt qua ranh giới (mọi loại, kể cả U Profile, thép chờ, thép cấy) | **segment lắp trước** trong các dải nó chạm | chưa đo lại |
| Proxy nằm trong dải | dải chứa tâm | 99% |
| TTS ở ranh giới | segment lắp trước (thanh chờ) | 95% so với file; phần lệch là lỗi file |
| TTP ở ranh giới | segment lắp trước, như TTS | 88 / 88 |
| GL ở ranh giới | segment của thanh nó gắn vào (lắp sau) | 93% so với file; phần lệch chủ yếu là GL trên thanh không phải X |

## 6. Sai sót trong file (không dùng làm đáp án)

- Cấu kiện không có segment là sai sót.
  - Nếu chỉ lẻ tẻ, bỏ qua.
  - Nếu số lượng lớn, dùng để tham khảo.
- A6 có 2 587 cấu kiện như vậy:
  - BW32 coupler `NN mm`: 3 024 geometry;
  - BW34 coupler `NN mm`, `TTSNN` trên một hàng: 1 440;
  - BW33 `Schub.oben`: 900;
  - BW32 `Rundstahlbew.obere`: 792;
  - các nhóm nhỏ khác.
- Số segment nằm ngoài dãy của block là sai sót: `Segmente 6` và `Segmente 9` ở B1; `Segmente 3`…`9` (1 chữ số) ở A6.
- TTS bị ghi segment lắp sau: xem mục 4.

## 7. Hướng thuật toán (dự kiến)

1. Lấy frame từ phần gán lớp, tìm phương thép chính có coupler. Gọi U là tọa độ dọc phương đó.
2. Tìm ranh giới dải: các cột TTS/GL và vạch đầu thanh. Kiểm bề rộng phần lớn ≈ 0,625 m.
3. Xác định hướng đánh số từ vị trí GL so với TTS (mục 4). Đánh số 01 từ dải đầu theo hướng đó.
4. Gán theo mục 5.
5. Ghi `Segmente NN` vào ObjectType qua recorder và history, giống phần gán lớp.
6. Báo cáo các ca khác với giá trị cũ (đúng ra là lỗi file) để người dùng kiểm.

Đánh giá: khả năng cao. Trên A6, các quy tắc đơn giản đã khớp 93–99% với file, và phần lệch đã xem phần lớn là lỗi file.

## 8. Đọc từ bản vẽ PDF (A6, BW31)

- Mọi block, kể cả block đánh số từ dưới lên, đều có **ranh giới dải vuông góc với thép nối coupler** (người làm bản vẽ xác nhận).
- **Mặt bằng** vẽ theo nhóm 3 segment: "Segmente 01 bis 03", "04 bis 06", "07 bis 09", "10 bis 12". Mỗi nhóm là một hình riêng trên bản vẽ.
- **Schnitt 6-6** ghi bề rộng từng dải (cm), khớp với dải đo từ IFC:

  | Đoạn | Rộng (cm) |
  |---|---|
  | mép | 14 |
  | dải | 62,5 |
  | dải | 62,5 |
  | dải | 76 |
  | dải | 62,5 |
  | dải | 62,5 |
  | dải | 62,5 |
  | dải | 62,5 |
  | dải | 41,75 |
  | dải | 41,75 |

  Đường kích thước dưới mặt bằng có thêm một đoạn 28 cm và các đoạn 62,5 lặp lại.
- Thép chính Ø28 trong bảng uốn chủ yếu L=62 cm, tức một thanh dài đúng một dải, nối hai đầu bằng muffe.
- **U Profile** là Traversen (thép U S235JR) kê giữa các lớp, có ghi chú dạng "U 65 (zwischen Lagen 4.-6.L)".
- Ghi chú bản vẽ: "Eingeklebte Bewehrung darf nur Abschnittsweise hergestellt werden" (thép cấy chỉ được làm theo từng đoạn). Thép cấy vào tường Schlitzwand là Pos 9020, "-einkleben"; các muffe của Pos 9020 giao rời.

## 9. Quy tắc chung (đã chốt)

- **Mọi loại cấu kiện gán theo dải chứa nó.** Gồm thép chính, Schub, Rand, Auskreuzung, U Profile, thép chờ (BW34), thép cấy (Pos 9020), MBT…
- **Nhóm rải hoặc thanh nằm trên nhiều dải thì lấy segment lắp trước.** Ngoại lệ duy nhất là đầu ren L0/GL và thanh mang nó: lấy segment lắp sau.
- **Dải chỉ chia trên mặt bằng, không chia theo chiều cao.** Thép đứng (Schub…) cùng coupler và đầu ren của nó, nếu cả cây nằm gọn trong một dải trên mặt bằng, thì thuộc dải đó. Quy tắc TTS/GL ở mục 4 chỉ dùng cho chi tiết nằm vắt qua ranh giới.
- **Ranh giới lấy cục bộ theo từng hàng** (vị trí đầu thanh X trong cùng hàng V), không lấy trung bình cả block. Ranh giới thật xê dịch khoảng ±2 cm giữa các hàng, và thép Schub đứng thường đứng sát ranh giới.
- Trong file đã nộp, những ca khác quy tắc này (ví dụ 33 `U Profile` ở BW32 được ghi segment lắp sau) bị coi là sai sót.

## 10. Đo thử quy tắc đã chốt trên A6

Cách đo:
- Ranh giới dải lấy theo vạch đầu thanh, trung bình cho cả block.
- Cấu kiện "chạm" một dải khi lấn vào dải đó hơn 5 cm (thép) hoặc 5 mm (proxy).
- GL lấy dải lắp sau; mọi thứ còn lại lấy dải lắp trước trong các dải nó chạm.

Có hai lần đo:
- **Lần 1**, ranh giới trung bình cả block: 20 559 / 21 441 = 95,9%. Lệch nhiều nhất là 266 đầu ren GL trên thép `Schub.unten` đứng: thanh đứng sát mép dải, ranh giới trung bình lệch ~2 cm nên tính nhầm sang dải bên cạnh.
- **Lần 2**, ranh giới cục bộ theo hàng (mục 9): **20 998 / 21 441 = 97,9%**. Toàn bộ ca Schub đã khớp. Phần lệch còn lại:

| Số lượng | Nhóm lệch | Nhận xét |
|---|---|---|
| ~290 | TTS ở ranh giới, file ghi segment lắp sau (BW31, BW32) | lỗi file đã biết (mục 4) |
| 30 | `U Profile`, file ghi segment lắp sau | lỗi file (mục 9) |
| ~120 | lẻ tẻ: Randbewehrung, Montageeisen, Auskreuzung, vài nhóm rải | chưa xem từng ca |

Trừ hai nhóm lỗi file đã biết, quy tắc khớp khoảng 99,4%.

## 11. Chạy tự động trên mọi block

Script tự làm hết, không dùng segment có sẵn trong file:
1. **Tìm phương chia dải và ranh giới.**
   - Thử cả hai phương U và V của frame (112,7°).
   - Ranh giới là vạch có nhiều thanh vừa kết thúc vừa bắt đầu: lấy số nhỏ hơn trong hai số đếm, ngưỡng ≥ 15% vạch mạnh nhất.
   - Hai vạch cách nhau dưới 20 cm thì giữ vạch mạnh hơn.
2. **Suy hướng đánh số.** Ở mỗi ranh giới, so vị trí trung bình của GL và của TTS; phía có GL là phía lắp sau.
3. **Gán theo mục 9.** Ranh giới lấy cục bộ theo từng hàng.
4. **So với segment trong file.** Bỏ qua cấu kiện trống hoặc có số ngoài dãy.

| Block | Phương dải | Số dải tìm được | Số segment trong file | Khớp | Ghi chú |
|---|---|---|---|---|---|
| A1 | U | 6 | 6 | 97,2% | lệch chủ yếu TTS ghi lắp sau (lỗi file) |
| A2 | U | 5 | 5 | 99,9% | |
| A3 | U | 6 | 6 | 99,8% | |
| A4 | **V** | 11 | 11 | 99,9% | dải theo phương còn lại, tự nhận đúng |
| A5 | **V** | 9 | 9 | 99,1% | lệch chủ yếu thép Schub (BW26) |
| A6 | U | 12 | 12 | 97,8% | TTS ghi lắp sau và U Profile (lỗi file) |
| B1 | U | 4 | 4 | 99,8% | Segmente 6, 9 là sai sót, đã bỏ qua |
| C1 | V (Y) | 10 | 10 | 88,9% → **99,3%** khi bỏ BW02 | sau khi gộp dải mép (mục 11a). File BW02 (bản rand) **ghi sai segment hoàn toàn** (đã xác nhận), không dùng làm đáp án |
| C2 | U | 5 | 5 | 93,5% | toàn bộ GL ở ranh giới 1\|2 (BW11, BW13) ghi Segmente 01: **lỗi file** (đã xác nhận) |
| C3 | U | 5 | 5 | 89,3% | dải cuối phần lớn ghi Segmente 04: **lỗi file** (đã xác nhận); 40% cấu kiện trống |
| C4 | U | 6 | 6 | 93,3% | 87% cấu kiện trống, chỉ so được 904 cái |
| C5 | U | 5 | 5 | 99,8% | |

Hướng đánh số suy từ GL/TTS đúng ở cả 12 block. Mọi ranh giới đều cho cùng một hướng.

### 11a. Dải mép không phải segment (C1)

- Dải hẹp vẫn là segment riêng, kể cả rất hẹp: C1 Segmente 10 chỉ 36 cm, A3 và A6 có dải 42 cm.
- Riêng C1, ở mép phía Segmente 01 có thêm một hàng coupler cách mép bê tông khoảng 26 cm. Hàng này nối sang thép cấy vào tường West wand và sang Platte B5.
- Theo chuỗi kích thước trên bản vẽ BW01 (từ Segmente 01: 65,5 / 50 / 50 / 39 / 61 / 50 / 50 / 50 / 50 / 36 cm), mẩu này nằm trong Segmente 01 (65,5 = 39 + ~26).
- Người làm bản vẽ giải thích, xem thêm Schnitt 1-1 của C1:
  - Phía trước Segmente 01 có nhóm **Pos 1007** cấy vào tường West wand (2x Ø28 -2.+10.L, "-einkleben").
  - Đầu coupler của nhóm này ngàm vào phạm vi Segmente 01 khoảng 30 cm.
  - Hàng coupler ở đó là chỗ nối thép cấy với thép Segmente 01, không phải ranh giới segment.
- Trong IFC:
  - các thanh Pos 1007 chạy từ hàng coupler vào tường thêm ~1,0 m;
  - TTS và GL ở hàng này đều ghi Segmente 01;
  - riêng các thanh 1007 bị để trống (sai sót).
- Theo quy tắc gộp, nhóm cấy 1007 và coupler của nó cũng thuộc Segmente 01 (đã xác nhận).
- **Quy tắc:** dải ở mép block mà số thanh chạy dọc dải dưới 40% dải kề thì không phải segment riêng (thường là đoạn thép cấy/neo vào tường), gộp vào dải kề.
  - C1: mẩu mép có 9 thanh, dải kề 34.
  - Ở các block khác, dải mép luôn có số thanh tương đương dải kề, nên quy tắc này không đổi kết quả.
- Không dùng bề rộng để nhận mẩu mép: thép nối sang B5 thò ra ngoài mép block khoảng 0,76 m, nên đo mép theo đầu thanh không ra mép bê tông.
- Cũng không dùng số coupler: ở block hình tam giác, ranh giới thật cũng ít coupler (A6 còn 29% so với trung vị).

## 12. Còn cần làm rõ / kiểm thêm

- Xem các ca lẻ tẻ còn lệch (Schub BW26 ở A5, ~120 ca ở A6).

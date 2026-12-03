# Logic suy luận của app: tự gán lớp thép (tab "Gán lớp")

Tài liệu nội bộ cho người phát triển: app suy ra lớp, loại, tên thép từ hình học như thế nào. **Nguyên lý lớp, Pos và mẫu Name** nằm ở [quycach-lage.md](quycach-lage.md); tài liệu này chỉ mô tả cách app suy luận ra các quy cách đó.

Code: `src/ifc/rebar-layers.js` (module thuần tính toán, không import three/state, chạy được bằng Node), `src/ifc/rebar-layer-run.js` (lấy dữ liệu từ scene, ghi IFC), kiểm tra nhanh `node scripts/check-rebar-layers.mjs`.

## 1. Phạm vi và giao diện

- Tab **"Gán lớp"** (nhóm Kiểm tra) chỉ hiện khi có file đang mở tên bắt đầu `32R` (dự án S21).
- Mỗi file chọn **kiểu bản vẽ**: Lớp dưới / Lớp trên / Cả trên và dưới / Rand / Thép chờ / Bỏ qua (bố cục 2 cột).
- **Tự đoán kiểu bản vẽ** khi mở file (`guessDrawingKinds`, chỉ điền file chưa chọn), từ hộp bao các thanh (8 góc boundingBox, không duyệt đỉnh):
  - File chính: thanh đứng (cao > 0,4 m, ngang < 0,6 m) < 20%. Có ≥ 2 file chính: cao độ trung vị thanh phẳng thấp → Lớp dưới, cao → Lớp trên. Chỉ 1 file chính: theo đa số chữ `oben`/`unten` trong Name.
  - File phụ: tên thép chờ (Anschluss, Konsol, Konstruktion, angeschweißt, Übergreifungsstoß) ≥ 30%, hoặc ≥ 50% thanh có chân thấp hơn đáy bản dưới quá 3 cm → Thép chờ; còn lại → Rand.
  - Kiểm trên 11 bộ mẫu: đúng 100%, cả khi mở đủ bộ lẫn mở từng file.
- Công tắc **Ghi đè tên đã có**; nút **Phân tích** (chia lát ~8 ms, có tiến trình).
- Kết quả: các danh sách **Sẽ gán / Ghi đè sai / Không xác định / Giữ nguyên / Lệch Pos**; phần từ nút Gán trở lên cố định, chỉ danh sách cuộn. Click dòng để chọn và zoom, Ctrl+click thêm vào vùng chọn.
- Nút **Gán N đối tượng vào IFC**: ghi Name mới; thanh không xác định giữ Name và ghi Description `Lage unbekannt - <lý do>`. Một recorder + một mục history (Ctrl+Z/Y), bật nút lưu.
- Xử lý **toàn bộ thanh** của file (không lọc theo tên), để sửa cả lỗi gán của Allplan.
- Chưa làm: combobox chọn số lớp trên/dưới khi chỉ mở riêng bản rand (hiện bản rand mở riêng dùng thanh phẳng của chính nó).

```mermaid
flowchart TD
    A["Phân tích"] --> B["Đặc trưng từng thanh (từ đỉnh mesh)"]
    B --> C["Hệ trục bản, phân loại bản rand"]
    C --> D["Vùng bậc: thanh xiên, đoạn dốc"]
    D --> E["Bảng lớp từ thanh phẳng chính (+ đoạn ngang dài)"]
    E --> F["Gán từng thanh: phẳng / bẻ / đứng / con kê"]
    F --> G["Vùng bậc: tiếp xúc, chồng pháp tuyến, chuỗi, thẳng hàng"]
    G --> H["Thép U, proxy theo thanh chủ"]
    H --> I["Gộp theo thực thể, kiểm Pos"]
```

## 2. Đầu vào và đơn vị xử lý

- Mỗi item là **một hình đặt** (một thanh): `{ key, sourceId, expressID, kind: bar|proxy|mesh, name, pts, d (NominalDiameter), pos }`. Đỉnh lấy từ mesh đã nạp (`matrixWorld`, đổi sang trục IFC Z-up), không stream lại web-ifc.
- Name gốc đọc lại bằng `GetLine` (userData.name thay tên trống bằng "Cấu kiện #id"); Pos lấy từ `userData.tag` (Tag hoặc Pset "Position number").
- App có **một THREE.Mesh cho mỗi hình đặt**, nhưng Name ghi theo **thực thể** (`sourceId:expressID`). Tính từng thanh rồi **gộp theo thực thể**; thanh trong thực thể ra kết quả khác nhau thì thực thể là "không xác định" với lý do `mehrere Lagen in einem Objekt (13./15.Lage)`.

## 3. Đặc trưng một thanh (`analyzeBar`)

- Trục chính PCA, chiều dài, hai đầu, `zmin/zmax`, độ dốc.
- web-ifc chỉ có đỉnh ở **hai mặt đầu** của thanh thẳng (vòng 12 đỉnh): thanh thẳng nhận theo bán kính xa trục nhất ≤ 25 mm, phân loại theo độ dốc trục.
- Hình dạng:

| Hình dạng | Điều kiện |
|---|---|
| `flat` | chênh Z ≤ 6 cm |
| `incl` | thanh thẳng dốc ≤ 70° |
| `straight` | thanh thẳng dốc > 70° |
| `L` / `C` / `bent` | thanh bẻ: có đoạn ngang (dài > 6 cm) trong dải 3,2 cm tính từ `zmin` / `zmax` ở một đầu / hai đầu / không có |

- Đoạn bẻ ngang: tâm, phương, chiều dài, hai mút `p0/p1`, cao độ.
- **Độ dốc thân** (`bodySlope`): từ mút đoạn bẻ tới tâm đầu kia. Móc dựng đứng ~80–90°, thân xiên vùng bậc 10–28°.

## 4. Hệ trục bản

- Góc chính = trung bình có trọng số của 4θ các thanh phẳng (mod 90°).
- Lớp ngoài cùng của bản dưới (hoặc trên) là Y: nếu đa số thanh lớp ngoài chạy theo góc chính thì đó là trục Y, trục X vuông góc. File chưa xoay ra 0°, file đã xoay về công trình (~112,8°) vẫn đúng.
- Phương thanh: lệch ≤ 20° so với trục X/Y; ngoài ra là "Richtung unklar".

## 5. Tiền tố loại từ tên (file lớp trên/dưới)

- Chuẩn hóa: `Schubb`/`Schubbewehrung` → `Schub`, `M`/`M.E.` → `Montageeisen`, `Abstandhalter` → `Abstandshalter`; `Rundstahlbew.oberste Lage...` → giữ nguyên (`oberste Lage`); `Anschlussbew...` → `Anschlussbewehrung`.
- Tiền tố lạ (`No Layer`, `UNKNOWN`...) coi như tên trống, tức thép chính.
- Tên riêng giữ nguyên: Auskreuzung, Anschluss, Konstruktion, Konsol, Übergreifungsstoß, Randbewehrung. Bản thép chờ: mọi thanh thành `Anschlussbewehrung` (trừ tên riêng). Thanh phẳng có phương X/Y, hoặc cây L/C có đoạn bẻ ngang, trùng Z một lớp cùng phương (khe ≤ tổng bán kính + `LEG_TOL`) → `Anschlussbewehrung.<mặt> <n>.Lage - <phương>-Richtung`; áp cho cả thanh tên Anschluss ở file khác.

## 6. Bản rand: loại theo hình học (`classifyRand`)

Không dựa tên Allplan (C2 ghi `Rundstahlbew` cho mọi thứ). Dùng hình dạng + đường kính danh nghĩa:

| Hình học | Ø | Loại |
|---|---|---|
| `zmin` thấp hơn đáy thanh phẳng thấp nhất bản dưới quá 3 cm | | `Anschlussbewehrung` (thép chờ vẽ chung, C3) |
| Phẳng | ≥ 25 | `Montageeisen` (kể cả khi trùng cao độ lớp chính) |
| Bẻ / đứng | ≥ 25 | `Abstandshalter` |
| `incl` dốc < 70°, hoặc L/C dốc < 60° và dài > 1 m | ≤ 16 | `Auskreuzungsbewehrung` |
| Thanh mảnh phẳng, ≥ 3 cao độ trong ô 0,1 m cùng phương (kể cả chéo) | < 25 | `Randbewehrung` |
| Còn lại | | `Schub` |

Phân loại chạy **trước** bước vùng bậc (Auskreuzung dốc 10–28° không bị coi là mặt dốc).

## 7. Bảng lớp

- Nguồn: thanh **phẳng chính** (`Rundstahlbew` hoặc tên trống) của file lớp dưới/trên (file "Cả trên và dưới" tách mặt theo khe Z lớn nhất), **không** gồm thanh gần vùng bậc; cộng thêm **đoạn ngang dài ≥ 1,5 m** của thép chính bẻ theo bậc.
- Gom **riêng từng phương** theo Z (dung sai 4 mm), sắp từ ngoài vào trong, đánh số chẵn Y / lẻ X (bỏ số khi hai phương liền kề trùng).
- Cụm cùng phương có dải Z chồng nhau (khác Ø trong một lớp) gộp làm một lớp, giữ danh sách `zs`. Bỏ cụm lẻ (1 thanh, tổng dài < 1 m).

## 8. Gán từng thanh

- **Thanh phẳng phương không theo X/Y**: tên trống / tên lạ / tên thép chính (gồm `Rundstahlbew.oberste` khi chạy lại) ở mặt trên → `Rundstahlbew.oberste` (A2, A3, C2, C3: thanh Ø14 rải đứng ở mép chéo); còn lại `Richtung unklar`.
- **Thanh phẳng**: khớp lớp cùng phương (dung sai theo bán kính) → nằm giữa hai lớp vuông góc n−1/n+1 → tì sát lớp vuông góc (n±1) → M.-E. chưa khớp thì lớp kế tiếp sau lớp trong cùng của mặt gần nhất. Tiền tố giữ `Schub` / `Montageeisen`, còn lại `Rundstahlbew`.
- **Thanh bẻ L/C**: lớp theo đoạn bẻ (ưu tiên lớp cùng phương với đoạn bẻ, khe ≤ r + r + 6 mm); C có hai đoạn trúng lớp → hai lớp; phương theo đoạn bẻ. Tên trống → `Rundstahlbew`. Có đoạn ngang ≥ 1,5 m (bẻ theo bậc) → **một lớp** theo đoạn ngang.
- **Thép rand (file lớp trên/dưới)**: cây L/C thép chính (tên `Rundstahlbew` hoặc trống), thân đứng (độ dốc thân > 60°), không phải cây bẻ theo bậc / thân xiên → tiền tố `Randstahlbew`, lớp và phương theo đoạn bẻ; **nhưng** nếu Ø của cây bằng Ø (trung vị) của lớp mà đoạn bẻ móc vào thì là đoạn bẻ của thép lớp → `Rundstahlbew` (A3/A4/A5 Ø14 móc lớp 0 Ø14). Thanh đứng thẳng nối đầu cây đó → `Rundstahlbew`.
- **Thanh đứng thẳng**: ở file lớp trên/dưới, thép chính đứng thẳng là đoạn nối của cây rand → `Randstahlbew.<mặt>`, mặt lấy theo cây `Randstahlbew` có móc mà nó nối đầu (đầu mút ≤ 0,25 m, cùng file), không thấy thì theo file. Còn lại: chỉ tiền tố loại; tên trống → `Lage unbekannt - Typ unbekannt`.
- **angeschweißt**: thực thể thép chờ mà mọi thanh đứng thẳng và không thanh nào có proxy (coupler/muffen) ghép vào → `angeschweißt`.
- **Con kê**: tính sau cùng, khi M.-E. đã có lớp: lớp gần nhất ngoài mỗi đầu (bảng lớp + M.-E.), cộng 1 vào phía trong.
- `oberste Lage` giữ tên; thanh phẳng `oberste` không vào bảng lớp.

## 9. Vùng bậc cao độ

1. **Nhận vùng bậc**: thanh `incl` dốc 10–28° (trừ tên riêng); **đoạn dốc ảo** tách từ thân xiên của cây bẻ (đoạn ngang dài ≥ 1,5 m rồi bẻ xiên, hoặc đoạn ngang ngắn với thân xiên 10–28°), dùng bán kính thật Ø/2. Lưới băm 0,3 m; thanh phẳng gần đó (≤ 1 ô, ΔZ < 0,15 m) không vào bảng lớp.
2. **Cây bẻ thân xiên** (đầu chuỗi, như Pos 1222): trục PCA dốc 10–28° **và** thân dốc ≤ 35°.
3. **Tiếp xúc**: lưới băm 3D, khoảng cách hai đoạn thẳng (Ericson); hai thanh vuông góc chạm nhau khi khe trong [−6 mm, +16 mm] (cho phép −20 mm với đoạn dốc ảo, sát chỗ uốn). Thanh phẳng chạm thanh xiên/cây bẻ thân xiên là thanh mặt dốc.
4. **Lan qua tiếp xúc**: tì lớp n từ phía trong → n+1, phía ngoài → n−1. Phiếu từ thanh phẳng lớp thường (không trên dốc) nặng gấp 3 phiếu qua trục PCA của cây bẻ.
5. **Chồng pháp tuyến**: mỗi mặt dốc đánh số liên tiếp theo khoảng cách dọc pháp tuyến, dời cả chồng theo đa số phiếu tiếp xúc.
6. **Chuỗi**: đoạn cùng phương nối đầu đường tim (≤ 5 mm) hoặc cùng thực thể là một chuỗi; lớp theo cây có móc (trọng số 1000), không gộp theo Pos.
7. **Thanh X trên dốc** đặt lại theo lớp Y đã chốt.
8. **Đoạn bẻ L/C ở vùng bậc** (hoặc không khớp theo Z): lớp theo thanh vuông góc tì vào đoạn bẻ; xét cả thực thể.
9. **Thanh đi kèm móc**: thanh phẳng vùng bậc không tì thanh nào nhưng nằm dọc, sát đoạn móc cùng phương (≤ r + r + 3 cm, ΔZ ≤ 2 cm) → lớp đoạn móc (C2 Pos 1304).
10. **Thẳng hàng**: thanh phẳng vùng bậc cùng đường tim (lệch ≤ 1 cm) và nối đuôi trong 1 m với thanh đã có lớp theo tiếp xúc → cùng lớp, lan nhiều lượt (C2 chỗ giáp vùng xiên / vùng thẳng).

## 10. Thép U / C (`zwischen Lagen`)

- Nhận theo tên (`U Profile`, `C60`, `C65`, `C100`, `E10`...) **hoặc hình học**: proxy dài > 0,3 m, nằm ngang, cao 30–120 mm (kể cả khi Allplan đặt tên thép).
- Lớp a, b: **thanh vuông góc thật sự tì vào mặt trên / mặt dưới** (lưới mặt bằng 0,5 m; chỉ dùng đoạn thẳng thật: thanh phẳng, thanh xiên, đoạn dốc ảo, đoạn ngang + thân của cây bẻ; sai lệch ≤ 30 mm vì U* có thép lá).
- Tì dưới `oberste Lage` → lớp trên = lớp dưới − 2.
- Vùng bậc, chỉ một đầu có thanh tì → đầu kia là lớp vuông góc liền kề (±2).
- Không có thanh tì → lớp kế theo Z, **chỉ xét lớp vuông góc** với U.
- Tên: `zwischen Lagen a.-b.oben Lage - X-Richtung`; hai mặt khác nhau: `a.unten-b.oben Lage`.

## 11. Proxy (coupler, muffen)

- Ghép theo **lưới đầu mút** (ô 0,25 m, cùng file): đầu trục, tâm dải trên/dưới và **hai mút của mỗi đoạn bẻ ngang** (MBT nối mút móc). Tâm proxy cách đầu mút ≤ 0,15 m; ưu tiên thanh có tên chứa `Lage`.
- Proxy lấy Name cuối của thanh chủ; thanh chủ không xác định thì lấy Name hiện tại của thanh chủ. Thực thể proxy nhiều hình đặt lấy tên đa số.
- Không có thanh chủ: giữ tên riêng; tên mặc định → `Lage unbekannt - kein Stab zugeordnet`.

## 12. Đồng bộ tên gán tay

Chữ ký hình học (hình dạng, Ø, chiều dài, chênh Z) của thanh mang tên riêng → gán **tên chuẩn (tiền tố)** cho thanh cùng chữ ký đang không xác định hoặc tên mặc định. Thanh đã nhận lớp (`n.Lage`) theo hình học thì giữ nguyên, không bị đổi.

## 13. Kiểm Pos (`posIssue`)

- Chỉ thép chính đã gán `Rundstahlbew.<mặt> N.Lage - <phương>`; Pos phải là số.
- So **hàng trăm** với mặt/phương tính ra (bảng ở quycach-lage.md mục 10); lệch thì thêm vào danh sách "Lệch Pos" kèm mẫu đúng (ví dụ `2XX / 12XX`).
- Chưa kiểm hàng nghìn (đầu ren): cần biết chắc thanh có coupler.

## 14. Hiệu năng

- Một lượt O(tổng số đỉnh) cho đặc trưng; gom lớp bằng sắp xếp Z; ghép thanh bằng lưới băm, không so từng cặp; không dùng CSG / bvhcast / raycast.
- Chia lát ~8 ms; ghi một recorder, một mục history, `buildAllGroupingCollections()` và `requestRender()` một lần.
- Danh sách kết quả vẽ tối đa 300 dòng.

## 15. Dữ liệu kiểm chứng

Thử bằng harness Node (web-ifc) trên các bộ file mẫu (P:, chỉ đọc):

| Bộ | Thư mục | Ghi chú |
|---|---|---|
| A1–A6 | `2610xx_Platte A1..A6(revise)` | phẳng, U Profile, A6 có rand BW33 |
| C1 | `260824/260828_C-West C1` | vùng bậc bằng thanh xiên + cây bẻ thân xiên |
| C2 | `260914_C-West C2 (Neu)` | vùng xiên cạnh vùng thẳng, tên `No Layer` |
| C3 | `260930_C-West C3 (Neu)` | 3 file, thép chờ vẽ chung bản rand, MBT |
| B1 | `260617_Platte B1`, `260917_Platte B1(revise)` | thép chính bẻ theo bậc dài ~11 m |

Kiểm nhất quán vùng bậc: mọi cặp thanh vuông góc tì nhau trên dốc phải lệch đúng 1 lớp (0 cặp sai trên các bộ trên). Không còn proxy mang tên `TTS` / `N mm`, không còn tên rỗng.

Số liệu tham khảo Platte A6 (BW31–BW34), file đã xoay ≈ 24,5° (Y ≈ 25°, X ≈ 115°):
- Cao độ lớp dưới: 0 → 29,016; 1 → 29,036; 2 → 29,064; 3 → 29,082; 4 → 29,100; 5 → 29,129 ... 14 → 29,343.
- Cao độ lớp trên: 0 → 30,903; 1 → 30,848; 2 → 30,820 ... 15 → 30,328; 16 → 30,300; M.-E. 30,272 = lớp 17.
- Thép chờ BW34: đầu dưới ≈ 28,80 (có coupler), đầu trên chạm lớp 2/6/10/14 mặt trên (khớp Pos 1601–1604).
- Đoạn bẻ cách tâm lớp 1–2 cm (đoạn bẻ tiếp xúc ngoài lớp), nên dung sai đoạn bẻ theo khe mặt thanh chứ không theo tâm.

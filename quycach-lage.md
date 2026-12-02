# Quy cách nhận diện lớp thép (Lage) và gán attribute tự động

Cơ sở cho tính năng "gán lớp tự động": nhận diện **số lớp, phương, loại thép** của thép chính, thép lắp dựng M.-E., thép hình U, thép lưới, thép rand/thép chờ; rồi ghi vào Name của đối tượng IFC.

Nguồn: 4 bản vẽ "Detail zur Nummerierung der Bewehrungslagen" (1:20, 1:10), mặt bằng "Abstandhalter - Grundriss", detail "Abstandhalter und Mattenbewehrung" (1:5), 4 file IFC mẫu `32R-08290-BW31..BW34-P1-_.ifc` (Platte A6) và giải thích của người dùng.

## 1. Thuật ngữ

| Từ Đức | Nghĩa |
|---|---|
| Lage | Lớp thép (số thứ tự lớp) |
| X-Richtung / Y-Richtung | Thanh có trục chạy theo X / Y của hệ dự án |
| oben / unten | Nhóm lớp trên / dưới |
| M.-E. (Montageeisen) | Thép lắp dựng: cây **vuông góc với lớp trong cùng** của nhóm, đặt bên dưới lớp đó để con kê đỡ được toàn bộ lớp |
| Thép hình U (U 60, U 65, U 100...) | Cây U kê giữa hai lớp. **Số = chiều cao mm**; dấu `*` (U 100*) = hàn thêm thép lá +5 mm (để có chiều cao như 105 mm khi không mua được) |
| zwischen Lagen a.-b.L | U nằm giữa lớp a và lớp b |
| Mattenbewehrung N94 | Thép lưới mạ kẽm N94, chống bong tróc khi cháy |
| Abstandhalter / Auskreuzung / Bügel | Con kê / giằng chéo / thép đai nối mặt trên với mặt dưới (không đánh số lớp) |
| Randbewehrung | Thép rand (cạnh bản) |
| Anschlussbewehrung | Thép chờ |
| Ancon TT, TTS | Đầu nối ren (coupler) |
| Cv | Lớp bê tông bảo vệ |

## 2. Hệ trục và mặt cắt

- **Khi gán, app làm việc trên IFC chưa xoay (các phương vuông góc với trục dự án)**: X-Richtung = thanh chạy theo trục X dự án, Y-Richtung = chạy theo trục Y dự án (đã xác nhận). Các file mẫu đang tham khảo (Platte A6, C-West C1) là bản **đã xoay về góc công trình sau khi gán attribute** (xoay ≈ 24,5°: thanh Y ở ≈ 25°, thanh X ở ≈ 115°), nên khi thử trên các file đó phải trừ góc xoay này.
- Trên mặt cắt, thanh Y là thanh dài, thanh X là chấm tròn.
- Mặt trên và mặt dưới đánh số lớp riêng, đều bắt đầu từ **0 ở ngoài cùng (sát Cv)** rồi tăng dần vào trong.

```mermaid
flowchart TB
    subgraph TOP["Mặt TRÊN (oben): 0 → n, đi xuống"]
        direction TB
        t0["Lớp 0: Y"] --> t1["Lớp 1: X"] --> t2["Lớp 2: Y"] --> t3["Lớp 3: X"] --> tn["... lớp trong cùng (sát M.-E.)"]
    end
    ME["M.-E. + Abstandhalter + Auskreuzung + Bügel"]
    subgraph BOT["Mặt DƯỚI (unten): 0 → n, đi lên"]
        direction TB
        bn["lớp trong cùng ..."] --> b3["Lớp 3: X"] --> b2["Lớp 2: Y"] --> b1["Lớp 1: X"] --> b0["Lớp 0: Y"]
    end
    TOP --> ME --> BOT
```

## 3. Quy luật đánh số lớp

1. **Hướng quyết định chẵn/lẻ (tuyệt đối)**: lớp chẵn (0, 2, 4...) = **Y**; lớp lẻ (1, 3, 5...) = **X**. Ghi chú `12.Lage unten -M.E (X)` trên một bản vẽ là bản vẽ sai.
2. **Lớp 0 luôn là Y**, ở ngoài cùng; đi vào trong theo cặp (1X, 2Y), (3X, 4Y)...
3. Số tăng từ ngoài vào trong; mặt trên và dưới đếm độc lập.
4. **Số lớp gắn với dải cao độ Z của cả segment**, không gắn với từng vùng. Lớp vuông góc với n−1 và n+1 và nằm giữa chúng là lớp n (lớp Y nằm giữa lớp 31 và 33 là lớp 32).
5. **Cao độ Z một mình chưa đủ** (mục 12.6): ở vùng bậc cao độ (Höhensprung), thanh chính bẻ xiên và các thanh xiên rải nghiêng, cùng một lớp nằm ở nhiều cao độ khác nhau. Khi đó lớp phải tính theo **khoảng cách vuông góc đến mặt ngoài** (theo pháp tuyến cục bộ), không theo Z đứng.
6. Một lớp có thể gồm nhiều thanh rời nhau (thanh ngắn, vùng khác nhau): vẫn cùng số lớp.
7. **Mặt cắt có bậc** (bản vẽ Segmente 01-09): vùng dày có thêm lớp ngoài (0 đến 15), vùng mỏng không có. Không đánh số lại theo vùng, vì số lớp theo dải Z chung (mục 4.4).
8. **M.-E. mang số lớp kế tiếp**: lớp trong cùng của nhóm + 1, đúng chẵn/lẻ theo hướng của nó (ví dụ `Montageeisen.oben 15.Lage - X-Richtung`).
9. **Dung sai gom lớp: 4 mm** (thử trước).
10. **Segment** đọc từ ObjectType ("Segmente NN") đã có sẵn, app không tính.

Ví dụ (bản vẽ 1): mặt trên 0Y, 1X, 2Y ... 15X, 16Y (17 lớp); mặt dưới 0Y ... 14Y (15 lớp).

## 4. Số Pos của thép thường

Pos mã hóa mặt, hướng và đầu ren:

| Hàng nghìn | Ý nghĩa |
|---|---|
| 0 / không có | không đầu ren |
| 1 | có đầu ren (mit Schraubenanschlüssen) |

| Mặt | Hướng | Không đầu ren | Có đầu ren |
|---|---|---|---|
| Trên | X | 3XX | 13XX |
| Trên | Y | 2XX | 12XX |
| Dưới | X | 1XX | 11XX |
| Dưới | Y | 1 đến 99 | 10XX |

Hàng trăm: 0 = dưới/Y, 1 = dưới/X, 2 = trên/Y, 3 = trên/X. Dùng để **kiểm chéo** với kết quả hình học.

Nhãn trên mặt bằng `[k x] n ø D / khoảng cách - a+b+c.L [-M.E]` (ví dụ `2x 11 ø 28 /12.5 -5+9.L`, `1x 6 ø 28 /12.5 -3+7+11.L-M.E`) cho biết **một Pos có thể trải qua nhiều lớp**; mỗi thanh vẫn chỉ thuộc một lớp. Danh sách này chỉ để đối chiếu.

## 5. Thép hình U

- Mỗi U kê giữa cặp lớp (a, b), a < b; các U nối tiếp thành chuỗi (2-6, 6-10, 10-14...). Ví dụ U 60 (0-2), U 100 (2-6, 6-10, 10-14), U 100* (14-18), U 65 (18-22 ... 30-34), U 40* (3-5, 7-9, 11-13).
- **Chiều cao U = khoảng hở giữa hai lớp** (U 100 kê 100 mm, U 100* kê 105 mm): dùng để kiểm chéo bằng hình học.
- **Phương** của U lấy theo **trục dài** của cây U.
- Name đích: `zwischen Lagen <a>.-<b>.L - <X|Y>-Richtung` (không ghi U100* vào Name).

```mermaid
flowchart LR
    L0["Lớp 0 Y"] ---|"U 60 (0-2)"| L2["Lớp 2 Y"] ---|"U 100 (2-6)"| L6["Lớp 6 Y"] ---|"U 100 (6-10)"| L10["Lớp 10 Y"]
```

## 6. Thép lưới (N94)

- Lưới mạ kẽm N94 đặt **ngoài lớp 0** (giữa lớp 0 và mặt bê tông), giữ bằng con kê xi măng sợi (4 cái/m²) và dây thép bọc nhựa Ø2.5 mm (từ 8 cái/m²); không cần chồng mí.
- Nhận ra theo **IfcReinforcingMesh** / mã loại N94 (BW31 có 6 thực thể, C-West BW01 có 2, đã mang Name `N94`). Name đích: **`N94`** ghi vào attribute Name (chưa ghi lớp).

## 7. Bản rand và thép chờ

Mỗi file IFC thường chỉ chứa một loại: thép dưới, thép trên, thép rand hoặc thép chờ (xem mục 9).

**Bản rand**: có hai lớp, trên và dưới. Số lớp của hai lớp này suy ra từ các bản lớp trên/dưới:
- Nếu **bản lớp trên và bản lớp dưới đang mở chung**: dùng thông tin của hai file đó để tìm số lớp của lớp trên và lớp dưới trong bản rand.
- Nếu **chỉ mở bản rand**: hiện combobox để người dùng chọn số lớp cho lớp trên và lớp dưới.

### 7.1 Thép đứng và thép bẻ ngang: số lớp theo đầu bẻ ngang

Áp dụng cho thép chịu cắt, thép bẻ và thép rand có đoạn đứng. Số lớp ghi là **lớp thép chính mà đoạn bẻ ngang đâm vào**:

| Dạng thanh | Số lớp ghi |
|---|---|
| Chữ L (một đầu bẻ ngang) | **1 lớp**: lớp mà đầu bẻ ngang đâm vào |
| Chữ C (một hoặc hai đoạn bẻ ngang vào lớp thép chính) | **2 lớp**: lớp của mỗi đầu bẻ (kể cả khi chỉ có một đoạn bẻ ngang, vẫn ghi 2 lớp) |
| Thanh đai (một cây đai trọn vòng, số ít) | **2 lớp** |

Phương của thanh đứng lấy theo phương của đoạn bẻ ngang.

### 7.2 Bản rand (BW33) và thép rand trong bản thép chính (BW31)

- **Bản rand là BW33.**
- IFC **BW31 cũng có thép rand**: thanh rand chạy dọc rồi **bẻ ngang vào thép chính**, bị ngắt đoạn vì phải chia segment, nên **phân định (vẽ) trong bản thép chính**. Vì vậy nhận diện thép rand phải làm được cả trong file lớp trên/dưới, không chỉ trong file rand.
- Số lớp của thép rand theo mục 7.1 (đầu bẻ ngang đâm vào lớp nào); lớp trên/dưới của bản rand lấy từ các bản đang mở chung hoặc combobox (như phần trên).

**Thép chờ (Anschlussbewehrung)**: **chỉ ghi Name = `Anschlussbewehrung`**, không kèm số lớp, phương hay Pos (đã chốt). Nhận diện theo mục 12.4.

## 8. Format Name

Name nằm ở tham số thứ 3 của thực thể (IfcReinforcingBar hoặc IfcBuildingElementProxy); ObjectType = "Segmente NN".

**Name đích** (chuẩn phương là `X-Richtung` / `Y-Richtung` cho mọi loại):

| Đối tượng | Name đích |
|---|---|
| Thép chính | `Rundstahlbew.<oben\|unten> <N>.Lage - <X\|Y>-Richtung` |
| M.-E. | `Montageeisen.<oben\|unten> <N>.Lage - <X\|Y>-Richtung` |
| Thép hình U | `zwischen Lagen <a>.-<b>.L - <X\|Y>-Richtung` |
| Thép lưới | `N94` |
| Thép đặc biệt (Schub, Abstandshalter, Auskreuzung, Randbewehrung, Anschlussbew., TTS...) | giữ tên riêng, **rule riêng sau** |

**Tên đang có trong 4 file mẫu** (để app nhận diện và chuẩn hóa):

| Loại | Ví dụ |
|---|---|
| Thép thường | `Rundstahlbew.oben 15.Lage - X-Richtung`, `Rundstahlbew.unten 0.Lage - Y-Richtung` |
| Biến thể cũ/sai | `... - Richtung X`, `Rundstahlbew.obere 1.Lage`, `Rundstahlbew.oben 1.Lage` (thiếu phương), `... - UNKNOWN`, `Rundstahlbew. unten 4. Lage` (dấu cách thừa) |
| Thép chịu cắt | `Schub.oben N.Lage-Richtung X`, `Schub.unten N.Lage-Richtung X` |
| M.-E. | `Montageeisen.oben 15.Lage - Richtung X`, `Montageeisen.unten 11.Lage - Richtung Y` |
| Con kê | `Abstandshalter.unten 9.Lage-oben 16-Lage` |
| Khác | `Randbewehrung`, `Auskreuzungsbewehrung`, `Konstruktionbewehrung`, `Anschlussbewehrung`, `Anschlussbew. o.N.L- Richtung Y`, `TTSNNN` (coupler), proxy `16 mm` (Ø) |

## 9. Quy trình gán và giao diện

**Tab riêng "gán lớp tự động"**:
- **Chỉ hiện tab và cho gọi chức năng khi dự án là S21**: có ít nhất một file đang mở có tên bắt đầu bằng `32R` (ví dụ `32R-08290-BW31-P1-_.ifc`). Không có file `32R` thì ẩn tab.
- Nút **Gán**: với mỗi file IFC đang mở, hiện combobox chọn **kiểu bản vẽ** (Lớp dưới / Lớp trên / **Cả trên và dưới** / Rand / Thép chờ). Mặt trên/dưới do người dùng chọn, không tự tính.
- Công tắc **Ghi đè thông tin**: bật thì ghi đè Name sẵn có; tắt thì chỉ ghi chỗ thiếu.
- Nút **Log**: popup thông tin các thanh đã gán, có tab **"Ghi đè sai"** liệt kê dòng tên cũ khác kết quả tính.
- Ghi **thẳng vào attribute IFC** để sửa và lưu lại; đưa vào history (Ctrl+Z/Y), bật `hasUnsavedChanges`.
- **Xử lý toàn bộ thanh** của bản vẽ (không lọc theo tiền tố Name), nhằm khắc phục lỗi gán trong Allplan (không gán được, không đồng bộ, sai lớp, sai chính tả).
- **Thanh không xác định được lớp**: giữ Name, ghi **Description** đánh dấu `Lage unbekannt` kèm lý do ngắn (ví dụ `Lage unbekannt - Form ändert sich in Z`); chuỗi chỉnh được trong tab. Sau đó người dùng lọc theo Description này và gán bằng công cụ sẵn có.

```mermaid
flowchart TD
    A["Bấm Gán"] --> B["Mỗi file IFC: chọn kiểu bản vẽ\n(Lớp dưới / Lớp trên / Cả trên và dưới / Rand / Thép chờ)"]
    B --> R{"Bản rand?"}
    R -- có, đang mở cùng bản trên/dưới --> R1["Lấy số lớp trên/dưới từ 2 file đó"]
    R -- có, chỉ mở bản rand --> R2["Combobox chọn số lớp trên và dưới"]
    R -- không --> C
    R1 --> C
    R2 --> C
    C["Xử lý toàn bộ thanh: phương theo trục dài,\ngom lớp theo Z (dung sai 4 mm), đánh số chẵn/lẻ,\nM.-E. lấy lớp kế tiếp, U lấy cặp lớp, N94 theo mã loại"] --> D{"Xác định được?"}
    D -- có --> E["Ghi Name chuẩn (mục 8)"]
    D -- không --> F["Ghi Description 'Lage unbekannt - lý do'"]
    E --> G["Log + tab 'Ghi đè sai'"]
    F --> G
```

## 10. Nhận diện loại thép bằng hình học (dự kiến, cần thử trên file mẫu)

Trả lời "có nhận được không": **phần chính thì có, phần đặc biệt chỉ tách thô được**. Các tên hiện có là thông tin tham khảo, không dựa hẳn vào (vì bị sai chính tả và thiếu).

| Loại | Dấu hiệu hình học |
|---|---|
| Thép chính (Rundstahlbew) | Thanh thẳng, nằm ngang, trục theo X hoặc Y, độ cao Z gần như không đổi dọc thanh |
| M.-E. | Thanh thẳng ngang, vuông góc với lớp trong cùng của nhóm và nằm ngay dưới/trên lớp đó |
| Thép hình U | Thanh uốn nhỏ, chiều cao Z ≈ 40 đến 110 mm, kẹp giữa hai lớp |
| Thép bẻ dọc (Schub, Abstandshalter, Bügel, Randbewehrung, thép chờ) | Có đoạn thẳng đứng, chiều cao Z lớn hơn U; tách được nhóm này, nhưng chia nhỏ từng loại cần rule riêng |
| Giằng chéo (Auskreuzung) | Có đoạn xiên |
| Coupler/đầu ren (TTS) | Đã có `rebar-connections.js` nhận diện thuần hình học |
| Thép lưới | Mã loại N94, ngoài lớp 0 |

## 11. Việc để ngỏ

Không còn mục nào chặn việc viết code; các quy tắc ghép proxy, khớp hình học (mục 14.1, 14.2) và ghi đè con kê (14.3) đã được xác nhận. Các tham số đề xuất ở mục 14 (dung sai khớp hình học, khoảng ghép proxy) sẽ chỉnh khi thử trên file mẫu.

## 12. Kết quả phân tích 4 file IFC mẫu (BW31 đến BW34) và PDF BW33/BW34

Phân tích bằng web-ifc trên từng thanh (từng hình đặt trong thực thể), đối chiếu với PDF.

### 12.1 Hệ trục cục bộ của bản xoay ≈ 24,5°

Hướng của từng thanh nằm ngang trong BW31/BW32 (2.700 thanh có tên phương):
- Tên `X-Richtung`/`Richtung X`: hướng ≈ **115°** (4.390 thanh, 100% cùng hướng).
- Tên `Y-Richtung`: hướng ≈ **25°** (1.037 thanh, 100% cùng hướng).

Hai phương vuông góc nhau, lệch ≈ 24,5° so với trục dự án. Nên "phương" của thanh phải tính theo hệ cục bộ của bản: **lớp 0 luôn là Y**, nên phương của lớp ngoài cùng cho biết trục Y, trục X vuông góc với nó. Độ chính xác của tên phương trong các file này là tốt (không thấy thanh nào có tên phương ngược với hình học). Một thực thể (IfcReinforcingBar) có thể chứa **nhiều thanh** (từng hình đặt, cách nhau ≈ 12,5 cm), nên phải đo từng hình đặt, không đo hộp bao của cả thực thể.

### 12.2 Cao độ Z xác nhận số lớp (thép chính)

Cao độ tâm lớp (m, hệ dự án, từ BW31 và BW32):
- `unten`: 0 → 29,016; 1 → 29,036; 2 → 29,064; 3 → 29,082; 4 → 29,100; 5 → 29,129; 7 → 29,175; 8 → 29,193; 9 → 29,222; 10 → 29,250; 11 → 29,268; 12 → 29,286; 14 → 29,343.
- `oben`: 0 → 30,903; 1 → 30,848; 2 → 30,820; 4 → 30,784; 5 → 30,719; 8 → 30,655; 9 → 30,590; 12 → 30,526; 13 → 30,461; 15 → 30,328; 16 → 30,300.

Số lớp tăng đơn điệu theo Z (từ mặt ngoài vào trong) cho cả hai nhóm; khoảng cách giữa các lớp liền kề ≈ 18 đến 30 mm (lớp có U giữa thì cách xa hơn). Bảng chiều cao lớp trong PDF BW33 khớp: lớp Ø28 dày 2,8 cm, lớp 0 trên 1,4 cm và dưới 1,2 cm, U 65 giữa lớp 3 lớp (2 đến 6: lớp 3, 4, 5).

Hệ quả: **số lớp có thể xác định bằng Z** (so với bảng Z của chính file hoặc của file lớp trên/dưới đang mở cùng), dung sai 4 mm hợp lý.

### 12.3 M.-E. và thép bẻ dọc ở BW33

- **M.-E.**: Name hiện là `Montageeisen.oben 15.Lage - Richtung X`, hướng 115° (đúng X-Richtung). Cao độ 30,272, đúng bằng **lớp 16 (30,300) trừ 28 mm**, tức là **lớp 17** (đúng với PDF: `-17.L-o.-M.E.`). Quy luật "M.-E. = lớp kế tiếp" được **người dùng xác nhận**: Name `15.Lage` hiện có trong IFC là sai, đúng phải là **17** (ví dụ cho tab "Ghi đè sai").
- **Thép đứng (Schub, Rundstahlbew dạng đứng, Abstandshalter, Auskreuzung)**: tên lớp trong Name **không khớp hình học**. Ví dụ `Rundstahlbew.oben 5.Lage - X-Richtung` thực ra có đầu trên ở lớp 0 và đầu dưới ở lớp 8; `Rundstahlbew.oben 7` có đầu trên ở lớp 1. Trong PDF các thanh này ghi theo lớp mà **đầu móc** chạm (ví dụ `501 5 ø 20 /25 -1.L-o.`, `1503 5 ø 20 /25 -13.L-u.`).
- Dấu hiệu hình học của thép đứng: trục chính thẳng đứng. Hai đầu thanh nằm ở hai lớp khác nhau (một đầu ở nhóm `oben`, đầu kia ở `unten`), nên cần hai số lớp (đầu trên, đầu dưới) chứ không phải một.
- **Abstandshalter**: chân đỡ ở lớp `unten` (nhãn 9, 11, 13) và đầu trên ở lớp 16 `oben`; chân thực tế nằm cách lớp trùng tên khoảng 1 đến 2 lớp (thanh đỡ nằm lên lớp, đỡ lớp trên). Cần rule riêng.
- PDF còn ghi các nhãn `-Abs.` (con kê), `-Auskreuzung` (giằng chéo), `-Zul.` (thép bổ sung), `-o.`/`-u.` (oben/unten).

### 12.4 Thép chờ (Anschlussbewehrung, BW34 và BW37)

PDF dùng nhãn `n ø 28 -<lớp>.L-A.E.` (A.E. = Anschlusseisen), Pos 1601 đến 1606:
- 1601: lớp 2; 1602: lớp 6; 1603: lớp 10; 1604: lớp 14 (đều `-A.E.`, đầu ren, 5 đến 6 thanh/hàng).
- 1605: `-A.E.` không có lớp (2x 5 ø 28).
- 1606: `4x ... -2.+6.+10.+14.L.` (nhiều lớp trong cùng một Pos).

Trong IFC (BW34):
- Name có sẵn: `Anschlussbew. o.<N>.L- Richtung Y` với N = 2, 6, 10, 14 (mỗi N có 90 hình đặt) khớp 1601 đến 1604; `Anschlussbewehrung` (94 thanh, ứng với 1605); `Konstruktionbewehrung` (115 thanh ngang, dưới đáy bản, cao độ 28,84 đến 29,50).
- **Hình học**: thanh đứng, đầu dưới ở cao độ ≈ 28,80 (dưới đáy bản, có coupler Ancon TT ở đầu), đầu trên chạm lớp xác định: `o.2` có đầu trên z = 30,834 = lớp 2 oben (30,820) + 14 mm (bán kính Ø28); tương tự `o.6` = 30,705 (lớp 6 30,691), `o.10` = 30,576 (lớp 10 30,562), `o.14` = 30,447 (lớp 14 30,433). Tức **đầu trên thanh chờ nằm ở lớp nào thì thanh mang số lớp đó**.
- Thép chờ `Anschlussbewehrung` (không số lớp, 1605) có đầu trên ở z = 29,85, lơ lửng giữa bản (vùng giữa, không chạm lớp nào); đúng với việc PDF ghi `-A.E.` không kèm số lớp.
- Name phương ghi `Richtung Y` mặc định; cần kiểm tra bằng hình học (phương của thanh chờ đứng là Z, nên "phương" lấy theo phương của lớp mà đầu thanh chạm: lớp chẵn là Y).

**Quyết định**: mọi thép chờ chỉ ghi Name `Anschlussbewehrung` (bỏ các tên `Anschlussbew. o.N.L- Richtung Y`). Số lớp mà đầu trên chạm (đo ở trên) chỉ dùng làm kiểm tra phụ, không ghi vào tên.

### 12.5 PDF và các file khác

- BW33 PDF: "Querkraftbew. / seitliche Bew., Abstandshalter" (thép chịu cắt, thép bên, con kê, giằng chéo, M.-E., bảng chiều cao con kê theo lớp, chi tiết Abstandhalter gồm chân đứng, Überleger và Auskreuzung).
- BW34 PDF: Anschlussbewehrung (thép chờ). BW37: các mặt cắt thép chờ. BW35/BW36: mặt cắt lớp dưới/trên.
- **Randeinfassung** (bản rand) xuất hiện trong PDF BW31 và BW32 (`Bew. Abfangdecke A6 - Randeinfassung - Grundriss`), trong IFC là các thanh `Randbewehrung` ở BW31/BW33. Cần xác nhận "bản rand" bạn nói là file nào.

### 12.6 Trường hợp C-West C1 (Höhensprung): Z không đủ để nhận lớp

Nguồn: `260828_C-West C1(revise)` (IFC BW01 lớp dưới, BW02 Querkraftbew./Höhensprung, BW03 lớp trên, BW05 thép chờ/Konsolbewehrung; PDF BW01 đến BW06).

- **Vùng phẳng** (BW01, lớp dưới, và phần dày của BW03): giống Platte A6. Tên, phương (25°/115° do xoay) và Z nhất quán, lớp tăng đều theo Z.
- **Vùng bậc cao độ** (BW03, lớp trên, từ lớp 13 trở đi): thanh chính **bẻ xiên một góc ≈ 18° so với mặt ngang** để chuyển từ cao độ trên xuống cao độ thấp (chênh ≈ 0,6 m). Số liệu:
  - `oben 13.Lage - X-Richtung`: 22 thanh nằm phẳng ở Z = 30,46, nhưng còn 15 thanh có **Z thay đổi dần 29,86 đến 30,33** (bước ≈ 0,08 m trên mỗi 0,24 m dọc phương rải): các thanh này được rải **dọc theo mặt dốc**, mỗi thanh một cao độ.
  - `oben 14.Lage - Y-Richtung`: 105 thanh phẳng ở Z = 30,43 và 88 thanh **xiên** ở bốn mức Z (30,01; 30,11; 30,20; 30,29) cùng một vị trí mặt bằng. Bốn mức này là các lớp xếp **chồng vuông góc với mặt dốc**, nhưng tên đều ghi `14.Lage`.
  - Lớp 16, 29, 31 và các thanh `oberste Lage` cũng có thanh xiên (độ dốc 17 đến 18°, hướng trên mặt bằng ≈ 22° bằng hướng thanh Y).
  - Lớp 32 và 34 nằm hoàn toàn ở vùng thấp (Z = 29,800 và 29,671).
- **Hệ quả cho thuật toán** (đã được người dùng nêu): nhận lớp theo cao độ Z **chưa đủ**. Cần:
  1. Phân loại từng thanh: phẳng, xiên (độ dốc ≈ 18°), đứng.
  2. Xác định **vùng bậc** (nơi có thanh xiên) và **mặt ngoài cục bộ**.
  3. Tính lớp theo **khoảng cách vuông góc đến mặt ngoài** (theo pháp tuyến mặt dốc) trong vùng bậc; thanh xiên cùng lớp với thanh phẳng ở hai đầu dốc.
  4. Thanh nào không khớp thì để Description `Lage unbekannt` như mục 9.
- BW02 (Querkraftbew. và Höhensprung) có tên khác BW33 của Platte A6: `Schubb.unten/oben N.Lage-Richtung X` (hai chữ b), `M.E.oben N.Lage - Richtung X` (viết tắt khác `Montageeisen`), tên trống `" "`; BW05: `Konsolbewehrung`, `Übergreifungsstoß Bewehrung`, `Anschlussbewehrung`; BW03: `oberste Lage, X-Richtung` / `oberste Lage, Y-Richtung`. Cần nhận cả các biến thể chính tả này. Thanh tên trống (phẳng hoặc bẻ L/C móc vào lớp) coi là thép chính `Rundstahlbew`; thanh đứng thẳng tên trống vẫn ghi `Lage unbekannt - Typ unbekannt`.

## 13. Logic code đã kiểm chứng và yêu cầu hiệu năng

Kiểm chứng bằng dữ liệu BW31, BW33 (Platte A6) và BW01/BW03 (C-West C1), cùng đọc `loader.js` và `properties.js`.

### 13.1 Đơn vị xử lý và ghi: theo thực thể (expressID)

- App tạo **một THREE.Mesh cho mỗi hình đặt** (`loader.js`), nhưng các mesh cùng thực thể dùng chung `userData.expressID`; Name chỉ ghi được **một giá trị cho cả thực thể** (`GetLine` rồi `WriteLine`).
- Một thực thể chứa tới 23 thanh. Trong 5 file mẫu, **hầu hết thực thể có các thanh cùng Z (chênh ≤ 4 mm)**, nhưng có ngoại lệ ở vùng bậc: BW03 có 33 thực thể có Z chênh tới 0,39 m, BW33 có 12 thực thể chênh 0,5 m.
- Quy tắc: tính lớp cho từng thanh, rồi **gộp theo thực thể**. Các thanh của một thực thể phải cùng kết quả; nếu khác nhau thì thực thể đó là "không xác định", ghi Description `Lage unbekannt - nhiều lớp trong một thực thể` (không tự tách thực thể).

### 13.2 Nhận diện hình dạng thanh (đã kiểm chứng trên BW31 và BW33)

Đặc trưng tính từ đỉnh mesh: trục chính (PCA), độ dốc so với mặt ngang, và **đoạn bẻ ngang ở hai đầu** (các đỉnh trong ≈ 3 cm tính từ Z thấp nhất/cao nhất; đoạn dài hơn 6 cm được tính là đoạn bẻ).

| Hình dạng | Điều kiện | Số lớp ghi |
|---|---|---|
| Thẳng ngang | trục gần ngang, không có đoạn bẻ | 1 lớp theo mục 3 |
| Xiên | độ dốc 17 đến 18° (vùng bậc) | 1 lớp, theo mục 12.6 |
| Chữ L | thân đứng, **một đầu** có đoạn bẻ ngang | 1 lớp (lớp của đoạn bẻ) |
| Chữ C / đai | thân đứng, **hai đầu** có đoạn bẻ | 2 lớp (mỗi đầu một lớp) |
| Đứng thẳng, không đoạn bẻ (đầu có coupler) | ví dụ `Schub.unten` ở BW33 (406 thanh, đầu có coupler proxy), `Randbewehrung` ở BW31 | **không ghi lớp**: thanh được nối bằng coupler với một thanh khác (ví dụ Pos 1503 nối với 1501) nên cùng loại thép với thanh đó; Name **chỉ gồm tiền tố loại** (ví dụ `Schub`), không lấy nguyên tên thanh được nối, không kèm lớp/phương |

Số liệu BW33: chữ L 702 thanh (Rundstahlbew.oben 406, Schub 296), chữ C/đai 749, đứng thẳng 430. Số liệu BW31: 66 chữ L, 44 đứng thẳng (Randbewehrung).

**Quan hệ đoạn bẻ và lớp** (kiểm chứng): tên lớp trong IFC không đáng tin, đoạn bẻ ngang cho lớp thật.
- `Schub.unten 1.Lage`: đoạn bẻ dưới ở lớp `unten 1` (+2 mm), đúng tên.
- `Schub.oben 0.Lage`: đoạn bẻ trên ở lớp `oben 0` (−8 mm), đúng tên.
- `Rundstahlbew.oben 5.Lage`: đoạn bẻ trên ở lớp `oben 1`, **tên sai** (5). `Rundstahlbew.unten 5.Lage`: đoạn bẻ dưới ở lớp `unten 1`, **tên sai**.
- **Dung sai khác thép chính**: tâm đoạn bẻ cách tâm lớp 1 đến 2 cm (đoạn bẻ nằm **tiếp xúc** ngoài lớp, ví dụ Ø20 đè lên lớp Ø8: cách 21 mm). Quy tắc: chọn lớp có **khe hở mặt thanh nhỏ nhất** (|Δz| ≈ bán kính đoạn bẻ + bán kính lớp, sai số 4 mm), đoạn bẻ nằm ở phía **ngoài** lớp được móc. Đầu không có lớp nào trong dung sai (ví dụ đầu dưới của `Schub.oben 0` ở Z lệch +417 mm so với lớp `unten 14`) thì bỏ qua đầu đó, không coi là lớp.

### 13.3 Khuôn Name hai lớp (đã chốt)

Thanh có hai lớp: **`<Loại>` + ` <a>.Lage-oben <b>.Lage` + phương nếu có**, trong đó vế `unten` đứng trước:

`<Loại>.unten <a>.Lage-oben <b>.Lage - <X|Y>-Richtung`

Ví dụ: `Schub.unten 1.Lage-oben 1.Lage - X-Richtung`.
- `<Loại>` là tiền tố theo mục đích: `Schub`, `Abstandshalter`, `Randbewehrung`...
- Phần lớp: lớp của đầu dưới (`unten`) rồi lớp của đầu trên (`oben`); thanh một lớp (chữ L) chỉ ghi một vế.
- Phương lấy theo phương của đoạn bẻ ngang; chỉ ghi khi có.
- Phần phương thống nhất cho mọi loại: ` - X-Richtung` / ` - Y-Richtung` (có khoảng trắng quanh dấu gạch), không dùng `-Richtung X`.
- **Auskreuzungsbewehrung**: không cần lớp và phương; chỉ cần tự nhận diện và đặt Name `Auskreuzungsbewehrung`.
- Thép chờ: Name `Anschlussbewehrung` (mục 7).
- Thanh đứng thẳng nối coupler: chỉ tiền tố loại (mục 13.2).

### 13.4 Mặt ngoài cục bộ ở vùng bậc

Theo đề xuất: dùng **mặt phẳng đi qua lớp 0 của vùng đó, theo hướng mặt dốc**; lớp trong vùng bậc tính theo khoảng cách vuông góc đến mặt này.

**Đã làm (kiểm chứng trên C-West C1 BW03):**
- Thanh xiên dốc 10 đến 28° tạo mặt dốc; thanh phẳng tì lên chúng là thanh rải trên mặt dốc.
- Dọc pháp tuyến mặt dốc các thanh xếp thành chồng đều (Y28, X28, Y8, X28, Y28...), đánh số liên tiếp như thép phẳng (chẵn Y, lẻ X).
- Số đầu chồng neo theo đa số điểm tiếp xúc với lớp phẳng đã biết: hai thanh vuông góc tì nhau lệch đúng 1 lớp (cho hở tới 16 mm vì 3D đã trừ theo hệ số gân).
- Kết quả C-West: lớp Y xiên 26, 28, 30, 32, 34, 36 và lớp X trên mặt dốc 27, 29, 31, 33, tăng đều từ ngoài vào.
- **Cây nối nhau cùng một lớp** (theo người dùng): các đoạn cùng phương có đầu đường tim trùng nhau (≤ 5 mm, hai đoạn của một cây bẻ) hoặc thuộc cùng một thực thể được gộp thành một chuỗi. Không dùng nối chồng (ở mặt dốc các lớp cùng phương xếp sát nhau, dễ gộp nhầm) và không gộp theo Pos (cùng Pos có thể ở hai chuỗi khác lớp).
- Lớp của chuỗi lấy theo **cây bẻ có thân xiên móc vào lớp** (đoạn bẻ ngang, ví dụ Pos 1222 móc lớp 18); không có thì theo đoạn phẳng đã biết lớp trong chuỗi; cuối cùng mới theo chồng pháp tuyến. Ví dụ C-West: 1222 → 1221 (bộ trên) → 1224 là lớp 18; 1226 → 1221 (bộ dưới) → 1229 là lớp 22.
- **Phương X trên mặt dốc** lấy theo các lớp Y đã chốt: thanh X tì lên thanh Y lớp n từ phía trong là lớp n+1, từ phía ngoài là lớp n-1 (nằm giữa Y n-1 và Y n+1 thì là n). Thanh phẳng chạm cây xiên hoặc cây bẻ thân xiên (khe ≤ 16 mm) đều tính là thanh mặt dốc.
- Thép U dạng cũ đặt tên `C60`, `C65`, `C100` (số là chiều cao mm) được nhận như `U Profile`. Cây C/U luôn là **cây kê, ghi hai lớp** `zwischen Lagen a.-b.L`, kể cả khi Allplan đặt tên thép (`Rundstahlbew.oben 17.Lage…`): nhận theo hình học (proxy dài > 0,3 m, nằm ngang, cao 30–120 mm). Lớp a, b là lớp của thanh vuông góc thật sự tì vào mặt trên và mặt dưới cây C (đúng cả trên mặt dốc); tì dưới `oberste Lage` thì lớp trên = lớp dưới − 2; không tìm được thanh tì thì lấy lớp kế trên/dưới theo cao độ Z.
- **Thép chính bẻ theo bậc** (Platte B1: cây Y dài ~11 m nằm ngang rồi bẻ xiên 10–28° xuống vùng thấp): đoạn ngang ≥ 1,5 m là thanh của lớp, nên được dùng để lập bảng lớp, và cây lấy **một lớp** theo đoạn ngang đó (không ghi hai lớp như cây C móc). Đoạn xiên được coi là thanh mặt dốc, nên thanh X rải theo dốc nhận lớp theo các quy tắc trên. Tên `Rundstahlbew.oberste Lage, …` giữ nguyên như `oberste Lage`.

### 13.5 Hiệu năng (bắt buộc)

- **Không stream lại web-ifc**: đọc `position` của mesh đã nạp (`BufferGeometry` + `matrixWorld`), chỉ biến đổi đỉnh một lần khi tính đặc trưng.
- **Một lượt O(tổng số đỉnh)** cho đặc trưng thanh (đo thực tế: BW33 khoảng 0,9 s gồm cả đọc file; BW32, 25.000 hình đặt, tương đương).
- **Gom lớp bằng sắp xếp theo Z** (O(n log n)), dùng bảng Z theo lớp; không so sánh từng cặp thanh (O(n²)). Cần ghép thanh xiên với thanh phẳng thì dùng **lưới băm theo tọa độ mặt bằng**.
- **Không dùng** CSG, `bvhcast` hay raycast cho tính năng này.
- **Chia lát thời gian** (khoảng 8 ms mỗi lát như `intersections.js`) cho file lớn, để giao diện không đơ; hiện thanh tiến trình trong tab.
- **Ghi một lần**: một recorder `createIfcRecorder()` cho cả lượt gán, **một mục history** (`pushHistory`), gọi `buildAllGroupingCollections()` và `requestRender()` đúng một lần ở cuối; không toast từng đối tượng.
- Log và danh sách "Ghi đè sai" lưu mảng đơn giản, popup dùng danh sách có phân trang/ảo hóa nếu hàng nghìn dòng.

## 14. Thép đặc biệt, proxy và con kê (quyết định cuối)

### 14.1 Proxy phải mang Name đúng theo thanh

Proxy (đầu coupler, đầu ren, phụ kiện nhỏ, ví dụ `Rundstahlbew...` dạng proxy, `TTSNNN`, `N mm`) **nhận Name của thanh chủ**, để khi lọc view theo lớp thì các đầu liên kết này hiện theo.
- Ghép proxy với thanh theo vị trí: tâm proxy nằm gần **đầu mút** của một thanh, trong khoảng cỡ (chiều dài coupler + Ø) từ đầu đó dọc trục thanh. Dùng **lưới băm theo tọa độ đầu mút** của các thanh để tránh so sánh từng cặp.
- `TTSNNN` và `N mm` là đối tượng mặc định của Allplan: **bắt buộc phải đổi tên**; nếu sau khi gán còn tên này nghĩa là chưa gán đầy đủ với thanh (đưa vào log "chưa ghép" và đánh dấu Description `Lage unbekannt`).
- Proxy không ghép được với thanh nào: giữ tên, ghi vào log.

### 14.2 Tên riêng đã gán tay: nhận diện bằng hình học và đồng bộ

| Tên | Xử lý |
|---|---|
| `oberste Lage, X-Richtung` / `oberste Lage, Y-Richtung` | **Giữ tên riêng**, không đổi |
| `Auskreuzungsbewehrung`, `Anschlussbewehrung`, `Konstruktionbewehrung`, `Konsolbewehrung`, `Übergreifungsstoß Bewehrung`, `Randbewehrung` | Đã gán tay. App **học đặc trưng hình học và cách bố trí** từ các đối tượng đã mang tên này, rồi **đồng bộ**: đối tượng nào có hình học và cách bố trí giống mà chưa được gán thì gán cùng tên |
| `TTSNNN`, `N mm` (mặc định Allplan) | **Luôn đổi** (mục 14.1) |
| Tên trống `" "` | Chưa gán: nhận diện và gán |

Đặc trưng để so khớp (đề xuất): hình dạng (thẳng/L/C/xiên), Ø, chiều dài, các dấu hiệu chỉ phương, lớp đầu bẻ chạm, khoảng cách rải. Mẫu học lấy từ **mọi file 32R đang mở**; loại nào không có mẫu thì không gán (đánh dấu `Lage unbekannt`).

### 14.3 Abstandshalter: lấy lớp kế tiếp hai đầu

Trong 3D, con kê đã bị **trừ chiều dài theo hệ số gân của thép chính, thép U và thép kê**, nên hai đầu trông bị hở. Quy tắc:
- **Đầu trên → lớp trên kế** (lớp gần nhất nằm phía trên đầu).
- **Đầu dưới → lớp dưới kế** (lớp gần nhất nằm phía dưới đầu).

Khuôn: `Abstandshalter.unten <a>.Lage-oben <b>.Lage`. Vì quy tắc này khác phép "khe hở nhỏ nhất" ở mục 13.2, số lớp tính ra có thể khác số trong tên cũ của Allplan (xem mục 12.3: lệch khoảng 1 đến 2 lớp ở đầu dưới). **Đã chốt: số mới ghi đè số cũ** (kết quả vẫn được liệt kê trong log).

### 14.4 Thép lưới

Name `N94` (IfcReinforcingMesh), ghi vào attribute Name.

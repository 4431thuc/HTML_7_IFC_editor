# Quy cách lớp thép (Lage), Pos và tên thép – dự án S21

Tài liệu giải thích **nguyên lý đánh số lớp thép, số Pos và cách đặt Name** cho mô hình thép Allplan của dự án S21 (file IFC `32R-...`). Áp dụng cho bản lớp dưới, bản lớp trên, bản rand và bản thép chờ.

Nguồn: các bản vẽ "Detail zur Nummerierung der Bewehrungslagen", "Abstandhalter - Grundriss", "Abstandhalter und Mattenbewehrung" và các bộ bản vẽ Platte A1–A6, B1, C-West C1–C3.

## 1. Thuật ngữ

| Từ Đức | Nghĩa |
|---|---|
| Lage | Lớp thép (số thứ tự lớp) |
| oben / unten | Nhóm lớp mặt trên / mặt dưới |
| X-Richtung / Y-Richtung | Thanh có trục chạy theo trục X / Y của bản |
| Rundstahlbew. | Thép chính (thép tròn của lớp) |
| Randstahlbew. | Thép rand: cây đứng ở mép bản móc ngang vào lớp thép chính, cùng đoạn đứng nối với nó |
| angeschweißt | Thanh hàn vào thép hiện hữu (không có đầu nối) |
| M.-E. (Montageeisen) | Thép lắp dựng, đỡ lớp trong cùng |
| Thép hình U (U 60, U 65, U 100...) | Cây U (hoặc C) kê giữa hai lớp |
| Abstandshalter | Con kê nối mặt dưới với mặt trên |
| Schub | Thép chịu cắt (đai, thanh đứng, thanh chữ L/C) |
| Auskreuzung | Giằng chéo |
| Randbewehrung | Thép rand (mép bản) |
| Anschlussbewehrung | Thép chờ |
| Mattenbewehrung N94 | Thép lưới mạ kẽm |
| Ancon TT, TTS, MBT | Đầu nối ren / muffen (coupler) |
| Höhensprung | Vùng bậc cao độ (mặt bản đổi cao độ, có đoạn xiên) |
| Cv | Lớp bê tông bảo vệ |

## 2. Mặt trên, mặt dưới và hướng đếm

- Mặt trên (oben) và mặt dưới (unten) **đánh số riêng**.
- Mỗi mặt bắt đầu từ **lớp 0 ở ngoài cùng** (sát lớp bê tông bảo vệ), rồi tăng dần **từ ngoài vào trong**.
- X-Richtung và Y-Richtung là hai phương vuông góc của bản (khi vẽ trong Allplan, trục bản trùng trục dự án). Trên mặt cắt, thanh Y là thanh dài, thanh X là chấm tròn.

```mermaid
flowchart TB
    subgraph TOP["Mặt TRÊN (oben): đếm 0 → n, đi xuống"]
        direction TB
        t0["Lớp 0: Y"] --> t1["Lớp 1: X"] --> t2["Lớp 2: Y"] --> t3["Lớp 3: X"] --> tn["... lớp trong cùng"]
    end
    ME["M.-E. + con kê + giằng chéo + thép chịu cắt"]
    subgraph BOT["Mặt DƯỚI (unten): đếm 0 → n, đi lên"]
        direction TB
        bn["lớp trong cùng ..."] --> b3["Lớp 3: X"] --> b2["Lớp 2: Y"] --> b1["Lớp 1: X"] --> b0["Lớp 0: Y"]
    end
    TOP --> ME --> BOT
```

## 3. Quy luật đánh số lớp

1. **Chẵn là Y, lẻ là X (tuyệt đối).** Lớp 0, 2, 4... luôn là Y; lớp 1, 3, 5... luôn là X. Ghi chú kiểu `12.Lage - X` là sai.
2. **Lớp 0 luôn là Y** và nằm ngoài cùng.
3. **Số lớp theo dải cao độ của cả bản**, không đánh lại theo từng vùng. Bản có bậc (vùng dày, vùng mỏng): vùng dày có thêm các lớp ngoài, vùng mỏng không có, nhưng một lớp ở đâu cũng mang cùng số.
4. **Lớp nằm giữa:** thanh vuông góc với lớp n−1 và n+1 và nằm giữa chúng là lớp n. Ví dụ thanh Y nằm giữa lớp 31 và 33 là lớp 32.
5. **Hai phương liền kề không có lớp xen giữa thì bỏ qua một số.** Ví dụ hai lớp Y nằm sát nhau, không có lớp X giữa: Y 2 rồi Y 4 (số 3 dành cho X không có).
6. Một lớp có thể gồm nhiều thanh rời nhau, thanh ngắn, nhiều vùng: vẫn cùng một số lớp.
7. **Thanh tì sát một lớp vuông góc** nằm ở lớp kề bên: phía trong là n+1, phía ngoài là n−1.

Ví dụ (Platte A6): mặt trên 0Y, 1X, 2Y ... 15X, 16Y; mặt dưới 0Y ... 14Y.

### 3.1 Vùng bậc cao độ (Höhensprung)

Ở vùng bậc, thép chính bẻ xiên (khoảng 15–20°) để đi từ cao độ trên xuống cao độ dưới. Khi đó:

- **Lớp đi theo mặt dốc**: một lớp chạy phẳng rồi bẻ xiên xuống vẫn giữ nguyên số lớp, dù cao độ thay đổi.
- Trên mặt dốc, lớp **đếm theo phương vuông góc với mặt dốc**, không theo cao độ đứng.
- Thanh X rải dọc mặt dốc thuộc lớp X của hàng mà nó tiếp nối từ vùng phẳng (ví dụ hàng 11 xuống dốc vẫn là 11).
- Thanh X tì lên thanh Y lớp n từ phía trong là n+1, từ phía ngoài là n−1.
- **Các đoạn của cùng một cây nối nhau** (đầu nối đầu ở chỗ bẻ) là cùng một lớp. Lớp của cả chuỗi lấy theo đoạn có móc ngang vào lớp. Ví dụ C-West C1: Pos 1222 móc lớp 18, nên 1222 → 1221 → 1224 đều là lớp 18.

## 4. M.-E. (Montageeisen)

- M.-E. là cây **vuông góc với lớp trong cùng** của nhóm, đặt ngay bên trong lớp đó để con kê đỡ được toàn bộ lớp.
- **M.-E. mang số lớp kế tiếp** (lớp trong cùng + 1, đúng chẵn/lẻ theo phương của nó). Ví dụ lớp trong cùng mặt trên là 16 (Y) thì M.-E. phương X là lớp 17: `Montageeisen.oben 17.Lage - X-Richtung`.

## 5. Thép hình U / C (kê giữa hai lớp)

- Cây U kê **giữa hai lớp vuông góc với nó**: cây U phương X kê giữa hai lớp Y (số chẵn).
- **Số trên tên U là chiều cao (mm)**: U 60, U 65, U 100. Dấu `*` (U 100*) là U có hàn thêm thép lá +5 mm (dùng khi cần 105 mm mà không có loại U 105).
- Chiều cao U bằng khoảng hở giữa hai lớp được kê. Ví dụ U 60 kê 0–2, U 100 kê 2–6, 6–10, 10–14; U 65 kê 18–22...; U 40* kê 3–5, 7–9.
- Cây C (C60, C65, C100) dạng cũ cũng là thép kê, đặt tên như U.
- **Cây U/C luôn ghi hai lớp và mặt**, không ghi như thép chính, kể cả khi Allplan đã đặt tên `Rundstahlbew...`.
- Phương của U lấy theo **trục dài** của nó.

```mermaid
flowchart LR
    L0["Lớp 0 Y"] ---|"U 60 (0-2)"| L2["Lớp 2 Y"] ---|"U 100 (2-6)"| L6["Lớp 6 Y"] ---|"U 100 (6-10)"| L10["Lớp 10 Y"]
```

## 6. Con kê (Abstandshalter)

- Mỗi đầu con kê lấy **lớp kế tiếp vào phía trong** của thanh nó tì vào, **tính cả M.-E.**
- Đầu dưới tì lớp mặt dưới n → `unten n+1`; đầu trên tì lớp mặt trên n → `oben n+1`.
- Ví dụ: M.-E. dưới ở lớp 11, M.-E. trên ở lớp 35 → `Abstandshalter.unten 12.Lage-oben 36.Lage`.

## 7. Thép đứng và thép bẻ (Schub, thép rand có đoạn đứng)

Số lớp ghi theo **lớp thép chính mà đoạn bẻ ngang móc vào**:

| Dạng thanh | Ghi |
|---|---|
| Chữ L (một đầu bẻ ngang) | **1 lớp**: lớp mà đoạn bẻ móc vào |
| Chữ C (bẻ ngang ở hai đầu) | **2 lớp**: lớp của mỗi đầu |
| Thanh đai trọn vòng | **2 lớp** |
| Thanh đứng thẳng, nối với thanh khác bằng coupler | **chỉ ghi loại** (ví dụ `Schub`), không lớp, không phương |

- Phương ghi theo phương của **đoạn bẻ ngang**.
- **Thép rand trong bản lớp trên/dưới** (`Randstahlbew`): đi thành một bộ. Phân biệt bằng **đường kính**: cây bẻ có cùng Ø với lớp nó móc vào là đoạn bẻ của chính thép lớp đó (`Rundstahlbew`, ví dụ Pos 1219 Ø14 móc lớp 0 Ø14 → `Rundstahlbew.oben 0.Lage - Y-Richtung`); khác Ø (Ø16 móc lớp Ø14/Ø28) mới là thép rand.
  - Phần có đoạn bẻ ngang móc vào lớp thép chính ghi lớp và phương theo đoạn bẻ: `Randstahlbew.oben 0.Lage - Y-Richtung`.
  - Phần đứng thẳng nối vào (qua coupler) chỉ ghi `Randstahlbew.oben` hoặc `Randstahlbew.unten`: cho biết nó nối vào phần neo ở lớp trên hay lớp dưới.
  - Ví dụ A4: cây Ø16 Pos 1006 móc lớp dưới 2 → `Randstahlbew.unten 2.Lage - Y-Richtung`; đoạn đứng Pos 1109 → `Randstahlbew.unten`.
- Cây thép chính bẻ theo bậc, có đoạn ngang dài là một phần của lớp (không phải móc): ghi **một lớp** theo đoạn ngang đó.

## 8. Các loại thép khác

| Loại | Quy cách |
|---|---|
| Thép lưới N94 | Lưới mạ kẽm đặt **ngoài lớp 0** (giữa lớp 0 và mặt bê tông), giữ bằng con kê xi măng sợi. Name `N94`, không ghi lớp |
| Thép chờ (Anschlussbewehrung) | Thanh thò ra ngoài bê tông để nối tiếp, đầu dưới có muffen nằm sâu hơn lớp 0 và lớp lưới. Thanh đứng ghi `Anschlussbewehrung`, không lớp, không phương. Thanh ngang, hoặc thép chờ có đoạn bẻ ngang, nằm trong một lớp thì ghi lớp và phương của lớp đó: `Anschlussbewehrung.oben 2.Lage - Y-Richtung` |
| Thanh hàn (angeschweißt) | Thanh đứng thẳng trong bản thép chờ **không có đầu nối** là thanh hàn vào thép hiện hữu: ghi `angeschweißt` |
| Giằng chéo (Auskreuzung) | Thanh xiên giữa mặt trên và mặt dưới. **Chỉ ghi `Auskreuzungsbewehrung`** |
| Thép rand (Randbewehrung) | Thanh nằm ngang ở mép bản, xếp chồng theo chiều dày bản. Ghi `Randbewehrung` |
| Lớp ngoài cùng có tên riêng | `oberste Lage, X-Richtung` / `oberste Lage, Y-Richtung`: **giữ nguyên tên** |
| Thanh ngang rải đứng theo Z ở mép bản mặt trên, phương không theo X/Y (mép chéo) | `Rundstahlbew.oberste`, đầu nối của nó cùng tên |
| Tên riêng khác | `Konstruktionbewehrung`, `Konsolbewehrung`, `Übergreifungsstoß Bewehrung`: giữ tên riêng |

Bản rand thường vẽ chung: thép chịu cắt, con kê, M.-E., giằng chéo, thép rand, đôi khi cả thép chờ. Thép rand có đoạn chạy dọc rồi bẻ ngang vào thép chính cũng có thể nằm trong bản lớp trên/dưới (do chia segment).

## 9. Đầu nối (coupler, muffen)

- Đầu nối ren (`TTS...`, `MBT ET`, `N mm`...) **mang cùng Name với thanh mà nó nối vào**, để khi lọc theo lớp thì đầu nối hiện cùng thanh.
- `TTSNNN` và `N mm` là tên mặc định của Allplan: **luôn phải đổi** sang tên của thanh.
- Muffen ở đầu thép chờ mang tên `Anschlussbewehrung`.

## 10. Số Pos của thép chính

Pos mã hóa **mặt, phương và đầu ren**:

| Mặt | Phương | Không đầu ren | Có đầu ren |
|---|---|---|---|
| Dưới | Y | 1 đến 99 | 10XX |
| Dưới | X | 1XX | 11XX |
| Trên | Y | 2XX | 12XX |
| Trên | X | 3XX | 13XX |

- **Hàng trăm**: 0 = dưới/Y, 1 = dưới/X, 2 = trên/Y, 3 = trên/X.
- **Hàng nghìn**: 1 = có đầu ren (mit Schraubenanschlüssen).
- Ví dụ: thép Y lớp trên có đầu ren → 12XX (Pos 1201...); thép X lớp dưới không đầu ren → 1XX. Pos `100` cho thép Y lớp trên là sai (phải 2XX hoặc 12XX).
- Các nhóm khác thường gặp trong bản vẽ mẫu: 5XX / 15XX thép của bản rand (chịu cắt, M.-E....), 16XX thép chờ.
- **Một Pos có thể trải qua nhiều lớp** (nhãn mặt bằng `[k x] n ø D / khoảng cách - a+b+c.L [-M.E]`, ví dụ `2x 11 ø 28 /12.5 -5+9.L`), nhưng **mỗi thanh chỉ thuộc một lớp**.

## 11. Mẫu Name

Phần phương thống nhất cho mọi loại: ` - X-Richtung` / ` - Y-Richtung` (có khoảng trắng quanh dấu gạch), không dùng `Richtung X`.

| Đối tượng | Name | Ví dụ |
|---|---|---|
| Thép chính | `Rundstahlbew.<oben\|unten> <N>.Lage - <X\|Y>-Richtung` | `Rundstahlbew.oben 15.Lage - X-Richtung` |
| M.-E. | `Montageeisen.<oben\|unten> <N>.Lage - <X\|Y>-Richtung` | `Montageeisen.oben 17.Lage - X-Richtung` |
| Thép U / C | `zwischen Lagen <a>.-<b>.<oben\|unten> Lage - <X\|Y>-Richtung` | `zwischen Lagen 12.-14.oben Lage - X-Richtung` |
| Con kê | `Abstandshalter.unten <a>.Lage-oben <b>.Lage` | `Abstandshalter.unten 12.Lage-oben 36.Lage` |
| Thép bẻ 1 lớp (L) | `<Loại>.<oben\|unten> <N>.Lage - <X\|Y>-Richtung` | `Schub.oben 1.Lage - X-Richtung` |
| Thép bẻ 2 lớp (C, đai) | `<Loại>.unten <a>.Lage-oben <b>.Lage - <X\|Y>-Richtung` | `Schub.unten 1.Lage-oben 1.Lage - X-Richtung` |
| Thanh đứng nối coupler | `<Loại>` | `Schub` |
| Thép rand có móc / đoạn đứng nối vào | `Randstahlbew.<mặt> <N>.Lage - <phương>` / `Randstahlbew.<mặt>` | `Randstahlbew.oben 0.Lage - Y-Richtung`, `Randstahlbew.oben` |
| Thanh hàn vào thép hiện hữu | `angeschweißt` | |
| Thép lưới | `N94` | |
| Thép chờ, giằng chéo, thép rand | `Anschlussbewehrung`, `Auskreuzungsbewehrung`, `Randbewehrung` | |
| Đầu nối | Name của thanh được nối | |

`<Loại>` theo mục đích của thanh: `Rundstahlbew`, `Schub`, `Montageeisen`, `Abstandshalter`...

**Các lỗi đặt tên hay gặp** (cần tránh):

| Lỗi | Ví dụ | Đúng |
|---|---|---|
| Phương viết kiểu cũ | `... 15.Lage - Richtung X` | `... 15.Lage - X-Richtung` |
| Sai chẵn/lẻ với phương | `Rundstahlbew.oben 2.Lage - X-Richtung` | lớp chẵn phải là Y |
| Thiếu phương, sai chính tả | `Rundstahlbew.obere 1.Lage`, `Schubb...`, `M.E.`, `... - UNKNOWN`, `No Layer` | theo mẫu trên |
| M.-E. không phải lớp kế tiếp | `Montageeisen.oben 15.Lage` khi lớp trong cùng là 16 | `17.Lage` |
| Thép U ghi như thép chính | `Rundstahlbew.oben 13.Lage` cho cây C | `zwischen Lagen 12.-14.oben Lage` |
| Đầu nối giữ tên mặc định | `TTS28`, `28 mm` | tên của thanh được nối |
| Một đối tượng chứa thanh của nhiều lớp | một bộ rải có thanh lớp 13 và lớp 15 | tách thành các đối tượng riêng theo lớp |

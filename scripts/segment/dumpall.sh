# Chạy trong thư mục tạm: bash <repo>/scripts/segment/dumpall.sh A1 A6 ... -> g_<block>.json (ANG=góc frame, mặc định 112.7)
export PATH="$PATH:/c/Users/Thuc.Hoang/tools/node/node-v26.13.1-win-x64"
S="P:/P_ZT_25/P25_MZT15_S21/05 Bewehrungsplanung-Reinforcement/03 Auslieferung-Submittal"
declare -A D=([A1]="261029_Platte A1(revise)" [A2]="261030_Platte A2(revise)" [A3]="261102_Platte A3(revise)" [A4]="261103_Platte A4(revise)" [A5]="261104_Platte A5(revise)" [A6]="261106_Platte A6(revise)" [B1]="260917_Platte B1(revise)" [C1]="260828_C-West C1(revise)" [C2]="260914_C-West C2 (Neu)" [C3]="260930_C-West C3 (Neu)" [C4]="261006-C-West C4 (Neu)" [C5]="261014-C-West C5 (Neu)")
for k in "$@"; do node "$(dirname "$0")/segdump.mjs" g_$k.json "$S/${D[$k]}/IFC/"*.ifc 2>&1 | grep -v WEB-IFC | sed "s/^/$k /"; done

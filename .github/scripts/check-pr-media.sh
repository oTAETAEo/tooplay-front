#!/usr/bin/env bash
# 화면을 바꾼 PR의 본문에 시뮬레이터 사진이나 영상이 있는지 확인한다.
# .github/workflows/pr-media.yml이 부른다. 로컬에서도 같은 방식으로 돌려 볼 수 있다.
#
# 입력
#   PR_BODY      PR 본문
#   NO_UI_LABEL  PR에 no-ui 라벨이 있으면 true
#   LIGHT_ONLY_LABEL  PR에 light-only 라벨이 있으면 true(다크 사진 확인을 건너뛴다)
#   표준 입력     PR에서 바뀐 파일 경로, 한 줄에 하나
#
# 사진이 필요한데 없으면 0이 아닌 값으로 끝난다.
set -euo pipefail

if [[ "${NO_UI_LABEL:-false}" == "true" ]]; then
  echo "no-ui 라벨이 있어 사진 확인을 건너뜁니다."
  exit 0
fi

# 화면에 보이는 것을 바꿀 수 있는 파일. 테스트 파일은 뺀다.
ui_files=$(grep -E '^(src/(app|features|shared/(ui|theme|i18n))/|assets/|app\.json$)' |
  grep -vE '\.test\.tsx?$' || true)

if [[ -z "$ui_files" ]]; then
  echo "화면 파일이 바뀌지 않아 사진 확인을 건너뜁니다."
  exit 0
fi

# 템플릿의 안내 주석(<!-- -->) 안 글자는 사진으로 치지 않는다.
# 웹에 끌어다 놓은 파일(user-attachments), <img>, <video>, 마크다운 이미지,
# 사진이나 영상 파일 주소 중 하나가 있으면 된다.
if ! printf '%s' "${PR_BODY:-}" | perl -0777 -ne '
  s/<!--.*?-->//gs;
  exit(m{github\.com/user-attachments/|<img\b|<video\b|!\[[^\]]*\]\([^)]+\)|https?://\S+\.(png|jpe?g|gif|webp|heic|mp4|mov|webm)\b}i ? 0 : 1);
'; then
  echo "::error title=시뮬레이터 화면이 없습니다::화면 파일을 바꾼 PR입니다. PR 본문에 시뮬레이터 사진이나 영상을 끌어다 놓으세요. 화면이 바뀌지 않는 PR이면 no-ui 라벨을 붙이세요."
  echo "바뀐 화면 파일:"
  printf '%s\n' "$ui_files"
  exit 1
fi
echo "PR 본문에서 사진이나 영상을 찾았습니다."

# 사진 크기. 끌어다 놓으면 GitHub가 원본 크기(width="1206" height="2622")로 붙여
# 한 장이 화면을 다 덮는다. 나란히 놓고 한눈에 비교할 수 있게 폭을 정해 둔다.
# - <img>는 width가 있어야 하고 MAX_IMG_WIDTH 이하여야 한다(권장 240).
# - height가 남으면 폭만 줄어 사진이 찌그러지니 지운다.
# - 마크다운 이미지(![]())는 크기를 정할 수 없어 쓰지 않는다.
MAX_IMG_WIDTH=300
if ! problems=$(printf '%s' "${PR_BODY:-}" | MAX_IMG_WIDTH=$MAX_IMG_WIDTH perl -0777 -ne '
  s/<!--.*?-->//gs;
  my $max = $ENV{MAX_IMG_WIDTH};
  my @bad;
  while (m{(<img\b[^>]*>)}gi) {
    my $tag = $1;
    my ($alt) = $tag =~ /\balt\s*=\s*"([^"]*)"/i;
    my $name = defined $alt && length $alt ? $alt : $tag;
    my ($w) = $tag =~ /\bwidth\s*=\s*"?(\d+)/i;
    if (!defined $w) { push @bad, "$name: width가 없습니다" }
    elsif ($w > $max) { push @bad, "$name: width=$w (최대 $max)" }
    push @bad, "$name: height를 지우세요" if $tag =~ /\bheight\s*=/i;
  }
  while (m{!\[([^\]]*)\]\([^)]+\)}g) {
    push @bad, ($1 ne "" ? $1 : "마크다운 이미지") . ": <img width=\"240\">으로 바꾸세요";
  }
  print "$_\n" for @bad;
  exit(@bad ? 1 : 0);
'); then
  echo "::error title=사진이 너무 큽니다::PR 본문의 사진을 <img width=\"240\">(최대 $MAX_IMG_WIDTH)으로 줄이고 height를 지운 뒤 표 한 줄에 세 장까지 나란히 두세요(CLAUDE.md \"브랜치와 머지\")."
  printf '%s\n' "$problems"
  exit 1
fi
echo "사진 크기가 알맞습니다."

# 다크 모드 사진. 다크에서 깨지는 화면은 라이트 사진으로는 보이지 않는다(ADR-0005).
# 표 머리 칸, <img>의 alt, 영상 주소가 있는 줄 중 하나에 "다크"(또는 dark)가 있어야 한다.
# 사진이 정말 다크로 찍혔는지는 보지 못하고 표시만 본다.
# 가입 흐름처럼 라이트로 고정된 화면만 바꾼 PR은 light-only 라벨을 붙이면 건너뛴다.
if [[ "${LIGHT_ONLY_LABEL:-false}" == "true" ]]; then
  echo "light-only 라벨이 있어 다크 모드 사진 확인을 건너뜁니다."
  exit 0
fi
if ! printf '%s' "${PR_BODY:-}" | perl -0777 -ne '
  s/<!--.*?-->//gs;
  my $dark = qr/다크|dark/i;
  my @lines = split /\n/;
  for my $i (0 .. $#lines - 1) {
    # 표 머리 줄: |로 시작하고 바로 아래 줄이 | --- | 구분선이다
    exit 0 if $lines[$i] =~ /^\s*\|/ && $lines[$i + 1] =~ /^\s*\|[\s:|-]+\|\s*$/ && $lines[$i] =~ $dark;
  }
  while (m{<img\b[^>]*>}gi) {
    my ($alt) = $& =~ /\balt\s*=\s*"([^"]*)"/i;
    exit 0 if defined $alt && $alt =~ $dark;
  }
  for my $line (@lines) {
    exit 0 if $line =~ m{github\.com/user-attachments/|<video\b|\.(mp4|mov|webm)\b}i && $line !~ /<img\b/i && $line =~ $dark;
  }
  exit 1;
'; then
  echo "::error title=다크 모드 사진이 없습니다::화면 파일을 바꾼 PR은 다크 모드 사진도 넣습니다(xcrun simctl ui <내 기기> appearance dark). 표 머리 칸에 \"(다크)\"를 쓰거나 <img>의 alt에 dark를 넣으세요. 라이트로 고정된 가입 흐름만 바꿨다면 light-only 라벨을 붙이세요."
  exit 1
fi
echo "다크 모드 사진을 찾았습니다."

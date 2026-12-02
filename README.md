# BARO CIGAR LIST

매장 시가를 제품명·브랜드·향미로 검색하고, 상세 정보와 두 제품의 차이를 확인하는 한국어 카탈로그입니다. 가격은 수록하지 않습니다.

## 매장 품목 수정

[시가 목록](dist/data/cigars.json)은 제품 객체를 담은 JSON 배열입니다. 기존 품목은 해당 객체를 수정하고, 새 품목은 배열에 객체 한 개를 추가합니다. 필수 필드는 `row`, `brand`, `name`입니다. `row`에는 다른 품목과 겹치지 않는 양의 정수를 사용하세요. 기존 번호는 상세 링크와 저장 목록에서 사용하므로 제품명이 바뀌어도 유지합니다.

아래는 새 품목용 형식 예시입니다. 번호와 이름을 실제 매장 정보로 바꿔 사용하세요.

```json
[
  {
    "row": 1001,
    "brand": "브랜드명",
    "name": "제품명과 규격"
  }
]
```

| 선택 필드 | 입력 방법 |
| --- | --- |
| `inventoryBrand`, `inventoryName` | 매장 목록의 원래 표기가 공식 명칭과 다를 때 입력합니다. 원래 명칭으로도 검색할 수 있습니다. |
| `notes` | 제조사 또는 같은 제품·규격의 리뷰에서 확인한 향미마다 `ko`(한국어), `en`(영어), `family`(플레이버 휠 계열)를 가진 객체를 배열에 넣습니다. 계열 키는 `wood`, `herb`, `floral`, `fruit`, `nut`, `spice`, `sweet`, `roast`, `grain`, `cream`, `leather`, `earth`, `other`입니다. |
| `reviews` | 규격까지 일치하는 리뷰를 해당 제품의 배열에 넣습니다. 각 리뷰에는 `publisher`(매체), `score`(100점 기준 숫자), `year`(발표 연도), `url`(원문 링크), `title`(리뷰 제목)을 기록합니다. |
| `image` | 사진을 `dist/images/`에 넣고 `images/파일명.webp`처럼 `dist/`를 기준으로 한 경로를 기록합니다. |
| `featuredOrder` | 추천 순서를 지정할 품목에만 숫자를 입력합니다. |

래퍼·바인더·필러를 수정할 때는 같은 제품과 규격의 제조사 자료를 확인하고 원문 링크를 함께 갱신하세요. 본사와 유통사의 산지 표기가 충돌하면 해당 제품의 본사 자료를 우선합니다. 초반·중반·후반이 명시되지 않은 시음 표현은 전체 풍미로 기록합니다.

## 로컬 미리보기와 오프라인 사본

저장소 루트에서 다음 명령을 실행한 뒤 [로컬 미리보기](http://localhost:8000)를 여세요.

```sh
python3 -m http.server 8000 --directory dist
```

오프라인 HTML은 생성 당시의 목록과 이미지를 담은 사본입니다. 데이터를 수정한 뒤 다음 명령으로 다시 생성하고 매장 기기의 기존 사본을 교체하세요.

```sh
python3 scripts/build-offline.py
```

## Cloudflare Pages 배포

Cloudflare Pages에서 **Git 저장소 연결**을 선택하고 아래 값을 설정합니다. [Git 연결 안내](https://developers.cloudflare.com/pages/configuration/git-integration/github-integration/) · [정적 HTML 배포 안내](https://developers.cloudflare.com/pages/framework-guides/deploy-anything/)

| 설정 | 값 |
| --- | --- |
| GitHub 저장소 | `ryuhojin/baro` |
| 프로덕션 브랜치 | `main` |
| 프레임워크 프리셋 | `None` |
| 빌드 명령 | 비워 두거나 `exit 0` |
| 빌드 출력 디렉터리 | `dist` |
| 루트 디렉터리 | 비워 두어 저장소 루트를 사용 |

GitHub에서 한 수정은 이 저장소와 연결된 Pages 프로젝트가 `main`의 변경 사항을 배포한 뒤 온라인 사이트에 반영됩니다. 배포 완료 여부는 Pages 프로젝트의 **Deployments**에서 확인하세요. [Cloudflare Pages 빌드 설정](https://developers.cloudflare.com/pages/configuration/build-configuration/)

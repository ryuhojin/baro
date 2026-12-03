# BARO CIGAR LIST

매장 시가를 제품명·브랜드·향미로 검색하고, 상세 정보와 두 제품의 차이를 확인하는 한국어 카탈로그입니다. 가격은 수록하지 않습니다.

## 매장 품목 수정

매장 품목과 재고 상태는 [시가 목록](dist/data/cigars.json)에서 관리합니다. 한 줄이 한 품목이며, `row` 번호로 [시가 상세 정보](dist/data/cigar-details.json)와 연결됩니다.

- **등록**할 때는 목록에 `row`, `brand`, `name`을 추가합니다. 한글 이름은 `koName`에 넣을 수 있습니다. 상세 정보는 나중에 채워도 됩니다.
- **품절·삭제·재입고** 처리는 해당 줄의 `status` 값만 바꾸면 됩니다. 같은 제품의 `row`는 계속 유지하고, 새 제품에는 사용한 적 없는 번호를 부여하세요.
- **스토어 픽**은 목록의 해당 줄에 `"storePick": true`를 넣어 지정합니다. 해제할 때는 이 필드를 지우거나 `false`로 바꾸세요. 기본 정렬에서는 스토어 픽이 목록 파일에 적힌 순서대로 먼저 나옵니다.

| `status` | 손님 화면 |
| --- | --- |
| `"입고"` | 목록에 정상 표시합니다. 상태가 생략된 기존 품목도 입고로 표시합니다. |
| `"품절"` | 사진이 흐려지고 품절 표시가 붙습니다. 상세 보기·저장·비교를 사용할 수 있습니다. |
| `"삭제"` | 목록·검색·저장·비교·상세 화면에서 숨깁니다. 목록과 상세 기록은 보관되며, 같은 줄을 `"입고"`로 바꾸면 다시 표시됩니다. |

목록 파일의 예시입니다.

```json
[
  {"row": 1001, "brand": "브랜드명", "name": "첫 번째 제품", "storePick": true, "status": "입고"},
  {"row": 1002, "brand": "브랜드명", "name": "두 번째 제품", "status": "품절"},
  {"row": 1003, "brand": "브랜드명", "name": "세 번째 제품", "status": "삭제"}
]
```

상세 파일에서는 같은 번호를 따옴표로 감싸고 제품 사진, 규격, 잎 구성, 향미, 리뷰 등을 입력합니다. 아래는 1001번의 규격을 추가하는 예시입니다.

```json
{
  "1001": {"vitola": "로부스토", "lengthMm": 127, "ring": 50}
}
```

| 상세 정보 필드 | 입력 방법 |
| --- | --- |
| `inventoryBrand`, `inventoryName` | 매장 목록의 원래 표기가 공식 명칭과 다를 때 입력합니다. 원래 명칭으로도 검색할 수 있습니다. |
| `notes` | 제조사 또는 같은 제품·규격의 리뷰에서 확인한 향미마다 `ko`(한국어), `en`(영어), `family`(플레이버 휠 계열)를 가진 객체를 배열에 넣습니다. 계열 키는 `wood`, `herb`, `floral`, `fruit`, `nut`, `spice`, `sweet`, `roast`, `grain`, `cream`, `leather`, `earth`, `other`입니다. |
| `reviews` | 규격까지 일치하는 리뷰를 해당 제품의 배열에 넣습니다. 각 리뷰에는 `publisher`(매체), `score`(100점 기준 숫자), `year`(발표 연도), `url`(원문 링크), `title`(리뷰 제목)을 기록합니다. |
| `image` | 사진을 `dist/images/`에 넣고 `images/파일명.webp`처럼 `dist/`를 기준으로 한 경로를 기록합니다. |
| `vitola`, `lengthMm`, `ring` | 같은 제품·규격의 이름, 길이(mm), 링 게이지를 기록합니다. 원문에 인치가 있으면 `lengthInches`에 `"3¾"`처럼 기록해 함께 표시할 수 있습니다. 규격표가 이미지로만 제공되는 제품은 이미지 속 수치도 확인하세요. |
| `leafDetails` | `wrapper`, `binder`, `filler`별로 재배지(`origin`)와 확인한 품종(`variety`)을 기록합니다. 계열만 알려진 경우에는 `varietyFamily`에 기록합니다. 가공법·색·잎의 수확 위치는 `character`에 넣습니다. |
| `leafAudit` | 잎 구성을 대조한 근거(`note`)와 자료(`sources`의 `label`·`url`)를 보관합니다. 제조사 자료에 없는 내용은 같은 블렌드·판본의 시음 기사나 출시 자료에서 확인합니다. |

래퍼·바인더·필러를 수정할 때는 같은 제품과 규격의 제조사 자료를 확인하고 원문 링크를 함께 갱신하세요. 본사와 유통사의 산지 표기가 충돌하면 해당 제품의 본사 자료를 우선합니다. 구간별 노트(`stages`)는 초반(`foot`)·중반(`body`)·후반(`head`) 모두에 같은 규격의 실제 시음 근거가 있을 때 입력합니다. 한두 구간만 확인된 제품은 확인된 맛을 `notes`의 전체 향미로 보여줍니다. `flavorReferences`에는 실제 사용한 향미 원문의 이름과 URL을 남깁니다. 가향 여부만 확인된 제품은 `flavoringNotes`와 `flavoringScope`로 따로 설명합니다.

구간별 설명(`stages[].summary`)은 “보리와 구운 밀의 고소한 풍미, 은은한 오크 향의 조화”처럼 짧게 씁니다. 향의 강도나 변화는 원문에 근거가 있을 때 표현합니다.

제품 사진은 규격·판본을 대조한 실물 이미지로 올립니다. 신규 사진의 제품 페이지와 원본 경로는 `imageReference`에 기록합니다. 토스카노 가리발디 사진은 Velq1958의 원본을 배경 분리·회전 후 WebP로 변환했습니다. [원본 사진](https://commons.wikimedia.org/wiki/File:ToscanoGaribaldi.jpg) · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)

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

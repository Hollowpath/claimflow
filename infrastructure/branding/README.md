# Cognito classic hosted UI logo

The classic sign-in page's styled banner comes from `CLAIMFLOW_HOSTED_UI_CSS` in `lib/claimflow-stack.ts`. The logo is not in CDK, because CloudFormation's `AWS::Cognito::UserPoolUICustomizationAttachment` has only `CSS`, `ClientId`, and `UserPoolId` properties. The logo is applied outside CDK with one AWS CLI call that sets the logo **and** the CSS together.

**Current state (6 December 2026).** The owner applied the logo and the existing CSS together to `ClaimFlowWeb` outside CDK. AWS returned a logo URL and confirmed that the CSS matched the repository. The owner confirmed the logo rendered without clipping on desktop and at about 390 px, and that the Email and Password fields showed visible keyboard focus. The focused Sign in button and Forgot password link were not recorded. **Recheck the logo after any CDK deployment that changes the branding attachment.** Restoring a page that originally had no logo is still unverified (step 5b). The steps below are kept for reapplying after such a deployment and for restoring.

| File                                                           | Purpose                                                                                          |
| -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| [`claimflow-hosted-ui-logo.png`](claimflow-hosted-ui-logo.png) | The asset to upload: white mark and wordmark on a transparent background, 214 x 56 px, 2.9 KB.   |
| [`claimflow-hosted-ui-logo.svg`](claimflow-hosted-ui-logo.svg) | Source of the PNG (the app's mark, and "ClaimFlow" in the system font stack, bold).              |
| [`write-hosted-ui-css.ts`](write-hosted-ui-css.ts)             | Writes the CSS from CDK to a file, byte for byte, so the CSS you apply is the CSS in the commit. |

**The asset.** The mark is the app's rounded square with the check cut out, so the banner colour shows through it. Everything is white on the transparent PNG, which reads at 10.8:1 on the banner's `#1d3a7a`. AWS's documented classic limits are: PNG or JPG that can scale to 350 x 178 px, at most 100 KB, a whole request under 135 KB, and CSS kept under 3 KB. `test/branding-logo.test.ts` checks these on every test run.

**The previews are mockups.** The preview images made for review (kept in the Git-ignored `.local/hosted-ui-logo/`) are a hand-built banner and card with the PNG placed on `#1d3a7a` at 350 px and 390 px widths. They are not renders of Cognito's page. In them the image fits at its own size, but Cognito's real markup, where it places the logo, and any default sizing it applies to the image (the CSS here sets no `.logo-customizable` rule) were not verified from the mockups; the owner's live check on 6 December 2026 (above) is the evidence.

## Read this before applying

- **Applying may not be reversible with documented tools.** AWS documents choosing or replacing a logo in the console (**Choose file** or **Replace current file**) and passing `--image-file` to the API. It documents no way to remove a logo, in the console or the API, and says nothing about whether a call without an image keeps or clears the existing one. Plan on the logo staying once it is applied. Because the banner is `#1d3a7a` in this CSS and `#1e40af` in the earlier CSS, a white logo reads on either.
- **A failed backup means stop.** Step 2 must finish with `Backup verified`. If it prints `STOP:` or anything else goes wrong, **do not run step 3**: fix the cause and start again from step 1 with a new `$W` folder.
- **The backup is bound to its target.** At its very end step 2 writes `$W/BACKUP_OK`, which records the verified account, region, pool ID, and client ID, plus `$W/check-target.sh`. Step 3 and both restore commands re-run that check first and refuse to call AWS if the current identity, region, pool, or client differs from the marker, so a backup of one target can never be used to change another.
- Run everything in **Git Bash** from the repository root, on the reviewed commit. Windows PowerShell 5.1 redirection writes UTF-16 and would corrupt the files. You need AWS CLI v2 credentials that allow `sts:GetCallerIdentity`, `cloudformation:DescribeStacks`, `cloudformation:DescribeStackResources`, `cognito-idp:DescribeUserPool`, `cognito-idp:DescribeUserPoolClient`, `cognito-idp:GetUICustomization`, and `cognito-idp:SetUICustomization`.

## Apply the logo and the current CSS together

AWS states that CSS and logo cannot be set separately, so the apply call sends both.

### 1. Set what you expect

```bash
export AWS_REGION=ap-southeast-1
EXPECTED_ACCOUNT=<the 12-digit ID of the AWS account that hosts ClaimFlow>
STACK=ClaimFlow
CLIENT_ID=$(aws cloudformation describe-stacks --stack-name "$STACK" \
  --query "Stacks[0].Outputs[?OutputKey=='WebClientId'].OutputValue" --output text | tr -d '\r')
POOL_ID=$(aws cloudformation describe-stack-resources --stack-name "$STACK" \
  --query "StackResources[?ResourceType=='AWS::Cognito::UserPool'].PhysicalResourceId" --output text | tr -d '\r')
W=.local/hosted-ui-branding/$(date +%Y%m%d-%H%M%S); mkdir -p "$W"
echo "$POOL_ID / $CLIENT_ID / $W"
```

### 2. Check the target and back it up (fails closed)

The whole block runs in a subshell with `set -euo pipefail`, so the first failing check ends it. It confirms the AWS account, the region, the stack, the one user pool, the exact app client (`ClaimFlowWeb`), and the pool's domain; requires a successful customization read for **that client** with **nonempty CSS**; and, if there is a prior logo, downloads it with `curl -f` and checks that it is a real, nonempty PNG or JPEG. Only after every check does it write `$W/BACKUP_OK` (the verified account, region, pool ID, and client ID) and `$W/check-target.sh`, which later steps use to confirm they are still pointed at that same target.

```bash
(
  set -euo pipefail
  fail() { echo "STOP: $*" >&2; exit 1; }

  [[ "$AWS_REGION" == ap-southeast-1 ]] || fail "region is '$AWS_REGION', expected ap-southeast-1"
  [[ "$EXPECTED_ACCOUNT" =~ ^[0-9]{12}$ ]] || fail "set EXPECTED_ACCOUNT to the 12-digit account ID"
  CALLER=$(aws sts get-caller-identity --query Account --output text | tr -d '\r')
  [[ "$CALLER" == "$EXPECTED_ACCOUNT" ]] || fail "signed in to account $CALLER, expected $EXPECTED_ACCOUNT"
  STACK_ID=$(aws cloudformation describe-stacks --stack-name "$STACK" --query 'Stacks[0].StackId' --output text | tr -d '\r')
  [[ "$STACK_ID" == "arn:aws:cloudformation:$AWS_REGION:$EXPECTED_ACCOUNT:stack/$STACK/"* ]] \
    || fail "stack is not in the expected account and region: $STACK_ID"
  [[ "$POOL_ID" =~ ^ap-southeast-1_[A-Za-z0-9]+$ ]] || fail "could not resolve exactly one user pool: '$POOL_ID'"
  [[ "$CLIENT_ID" =~ ^[A-Za-z0-9]+$ ]] || fail "could not resolve exactly one app client: '$CLIENT_ID'"
  CLIENT_NAME=$(aws cognito-idp describe-user-pool-client --user-pool-id "$POOL_ID" --client-id "$CLIENT_ID" \
    --query UserPoolClient.ClientName --output text | tr -d '\r')
  [[ "$CLIENT_NAME" == ClaimFlowWeb ]] || fail "app client is '$CLIENT_NAME', expected ClaimFlowWeb"
  DOMAIN=$(aws cognito-idp describe-user-pool --user-pool-id "$POOL_ID" --query UserPool.Domain --output text | tr -d '\r')
  [[ "$DOMAIN" == "claimflow-$EXPECTED_ACCOUNT" ]] || fail "pool domain is '$DOMAIN', expected claimflow-$EXPECTED_ACCOUNT"
  echo "Target confirmed: account $CALLER, $AWS_REGION, pool $POOL_ID, client $CLIENT_ID ($CLIENT_NAME)"

  aws cognito-idp get-ui-customization --user-pool-id "$POOL_ID" --client-id "$CLIENT_ID" \
    --output json > "$W/before.json" || fail "could not read the current customization"
  W="$W" CLIENT_ID="$CLIENT_ID" node - <<'JS'
const fs = require('fs');
const fail = (m) => { console.error('STOP: ' + m); process.exit(1); };
const u = JSON.parse(fs.readFileSync(process.env.W + '/before.json', 'utf8')).UICustomization;
if (u === undefined || u === null) fail('the read returned no customization');
if (u.ClientId !== process.env.CLIENT_ID) fail(`the customization belongs to "${u.ClientId}", not the ClaimFlowWeb client`);
if (typeof u.CSS !== 'string' || u.CSS.trim() === '') fail('the current CSS is empty, so there is nothing to restore');
fs.writeFileSync(process.env.W + '/before.css', u.CSS);
fs.writeFileSync(process.env.W + '/before-image-url.txt', u.ImageUrl ?? '');
console.log(`Current CSS: ${u.CSS.length} characters. Prior logo: ${u.ImageUrl ? 'yes' : 'none'}.`);
JS

  IMG=$(cat "$W/before-image-url.txt")
  if [[ -n "$IMG" ]]; then
    [[ "$IMG" == https://* ]] || fail "unexpected ImageUrl: $IMG"
    curl -fsS --retry 2 -o "$W/before-logo.bin" "$IMG" || fail "could not download the prior logo"
    W="$W" node - <<'JS'
const fs = require('fs');
const crypto = require('crypto');
const fail = (m) => { console.error('STOP: ' + m); process.exit(1); };
const b = fs.readFileSync(process.env.W + '/before-logo.bin');
const png = b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
const jpg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
if (b.length === 0 || !(png || jpg)) fail('the downloaded prior logo is empty or is not a PNG or JPEG');
const sha = crypto.createHash('sha256').update(b).digest('hex');
fs.writeFileSync(process.env.W + '/before-logo.sha256', sha + '\n');
console.log(`Prior logo saved: ${png ? 'PNG' : 'JPEG'}, ${b.length} bytes, sha256 ${sha}`);
JS
  fi

  # The re-check that steps 3 and 5 source before any write.
  cat > "$W/check-target.sh" <<'SH'
# Sourced inside a `set -euo pipefail` subshell; exits that subshell on any mismatch.
fail() { echo "STOP: $*" >&2; exit 1; }
M="${W:?W is not set}/BACKUP_OK"
[[ -s "$M" ]] || fail "no verified backup marker in $W"
marker() { grep -m1 "^$1=" "$M" | cut -d= -f2- | tr -d '\r'; }
[[ "$AWS_REGION" == "$(marker REGION)" ]] || fail "region '$AWS_REGION' differs from the backup's '$(marker REGION)'"
[[ "$POOL_ID" == "$(marker POOL_ID)" ]] || fail "user pool '$POOL_ID' differs from the backup's '$(marker POOL_ID)'"
[[ "$CLIENT_ID" == "$(marker CLIENT_ID)" ]] || fail "app client '$CLIENT_ID' differs from the backup's '$(marker CLIENT_ID)'"
NOW=$(aws sts get-caller-identity --query Account --output text | tr -d '\r')
[[ "$NOW" == "$(marker ACCOUNT)" ]] || fail "signed in to account $NOW, but the backup was taken in $(marker ACCOUNT)"
NAME=$(aws cognito-idp describe-user-pool-client --user-pool-id "$POOL_ID" --client-id "$CLIENT_ID" \
  --query UserPoolClient.ClientName --output text | tr -d '\r')
[[ "$NAME" == ClaimFlowWeb ]] || fail "app client is '$NAME', expected ClaimFlowWeb"
echo "Target matches the backup: account $NOW, $AWS_REGION, pool $POOL_ID, client $CLIENT_ID"
SH
  {
    echo "ACCOUNT=$CALLER"
    echo "REGION=$AWS_REGION"
    echo "POOL_ID=$POOL_ID"
    echo "CLIENT_ID=$CLIENT_ID"
    echo "STACK=$STACK"
  } > "$W/BACKUP_OK"
  echo "Backup verified in $W"
)
```

If the last line is not `Backup verified in ...`, **stop here**.

### 3. Export the CSS and apply (one fail-fast block)

The CSS export and the apply run in the same subshell with `set -euo pipefail`. The export happens first, before any AWS call, to a **new** file that must exist, be nonempty, and be under 3 KB. Then the block re-checks that the current identity and target match the backup marker, and only then sends the write.

```bash
(
  set -euo pipefail
  fail() { echo "STOP: $*" >&2; exit 1; }
  NEW="$W/new.css"
  LOGO=infrastructure/branding/claimflow-hosted-ui-logo.png

  [[ ! -e "$NEW" ]] || fail "$NEW already exists; use a new folder from step 1"
  [[ -s "$LOGO" ]] || fail "the logo file is missing or empty"
  npx tsx --tsconfig infrastructure/tsconfig.json infrastructure/branding/write-hosted-ui-css.ts "$NEW" \
    || fail "the CSS export failed"
  [[ -s "$NEW" ]] || fail "the exported CSS is missing or empty"
  [[ $(wc -c < "$NEW") -lt 3072 ]] || fail "the exported CSS is over 3 KB"
  ls -l "$LOGO" "$NEW"   # expect 2907 bytes and the CSS size of the reviewed commit (739 at review)

  . "$W/check-target.sh"
  aws cognito-idp set-ui-customization --user-pool-id "$POOL_ID" --client-id "$CLIENT_ID" \
    --css "file://$NEW" --image-file "fileb://$LOGO"
  echo "Applied the logo and CSS to $CLIENT_ID"
)
```

If it prints `STOP:`, nothing was sent. The AWS CLI Base64-encodes the image itself, and only the `ClaimFlowWeb` client is changed.

### 4. Verify

```bash
aws cognito-idp get-ui-customization --user-pool-id "$POOL_ID" --client-id "$CLIENT_ID" \
  --output json > "$W/after.json"
node -e "const fs=require('fs');const u=JSON.parse(fs.readFileSync(process.argv[1],'utf8')).UICustomization;console.log('ClientId:',u.ClientId,'| ImageUrl:',u.ImageUrl??'MISSING','| CSS identical to repo:',u.CSS===fs.readFileSync(process.argv[2],'utf8'))" \
  "$W/after.json" "$W/new.css"
```

Expect your client ID, an `ImageUrl`, and `CSS identical to repo: true`. AWS says changes can take up to a minute to appear. Then, in a private browser window, open `https://d3vq4pyeoivioy.cloudfront.net` and choose **Sign in**:

1. **Logo.** The white mark and "ClaimFlow" are centred inside the `#1d3a7a` band, sharp and not clipped, at desktop width and at about 390 px (browser device mode). If the logo is not inside the band (white on white, so invisible), or it is oversized or cropped, go to step 5 and report it.
2. **Keyboard focus.** Press Tab from the top. The email field shows a 2 px `#1d3a7a` border and the password field the same. **Forgot your password?** shows a visible focus indicator, and so does **Sign in**. Cognito's own focus style on the button was steel-blue on the earlier page and the CSS cannot change it, so note what you see. Shift+Tab goes back through the same order.
3. **Input boundary and text.** Inputs have a clearly visible grey-blue border, and labels and the description text are readable.

Error-message styling and the callback after a real sign-in are outside this check.

### 5. Restore the previous state

Use the files saved in step 2. The two commands below are **mutually exclusive**: run only the one that matches what step 2 reported. Each block checks that the current identity and target match the backup marker before it calls AWS, and refuses to run if the backup is of the other kind.

**5a. Step 2 reported a prior logo.** Restore the old CSS and the old logo together:

```bash
(
  set -euo pipefail
  fail() { echo "STOP: $*" >&2; exit 1; }
  [[ -s "$W/before.css" ]] || fail "before.css is missing or empty"
  [[ -s "$W/before-logo.bin" ]] || fail "this backup has no prior logo: use 5b, not 5a"
  [[ "$(sha256sum "$W/before-logo.bin" | cut -d' ' -f1)" == "$(tr -d '\r\n' < "$W/before-logo.sha256")" ]] \
    || fail "before-logo.bin no longer matches the checksum taken at backup"
  . "$W/check-target.sh"
  aws cognito-idp set-ui-customization --user-pool-id "$POOL_ID" --client-id "$CLIENT_ID" \
    --css "file://$W/before.css" --image-file "fileb://$W/before-logo.bin"
  echo "Restored the prior CSS and logo"
)
```

**5b. Step 2 reported no prior logo** (the expected case). This restores the old CSS and sends no logo:

```bash
(
  set -euo pipefail
  fail() { echo "STOP: $*" >&2; exit 1; }
  [[ -s "$W/before.css" ]] || fail "before.css is missing or empty"
  [[ ! -e "$W/before-logo.bin" ]] || fail "this backup has a prior logo: use 5a, not 5b"
  . "$W/check-target.sh"
  aws cognito-idp set-ui-customization --user-pool-id "$POOL_ID" --client-id "$CLIENT_ID" \
    --css "file://$W/before.css"
  echo "Restored the prior CSS (no logo sent)"
)
```

After either, repeat the read in step 4 against `$W/before.css` instead of `new.css`. Restoring a page that originally had no logo (5b) is **unverified**, and its result is **not documented**: AWS says CSS and logo cannot be set separately and does not say whether a call without an image is accepted, keeps the logo, or clears it. If the call is rejected, or `ImageUrl` is still present afterwards, the new logo stays with the restored CSS. AWS documents no console or API way to remove a logo, so do not improvise one. Keep `$W`, record what you saw, and tell Codex.

## What still needs live confirmation

| Question                                                                                   | What the AWS docs say                                                                                                        | How to confirm                                                                                                   |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Does the logo render inside the blue banner, at 350 px and 390 px, without clipping?       | The logo is centred above the input fields. `.logo-customizable` accepts only `max-width`, `max-height`, `background-color`. | Owner confirmed on 6 December 2026; recheck after a CDK deployment that changes the attachment (step 4, item 1). |
| Can a logo be removed, in the console or by API?                                           | Not documented. The console offers **Choose file** and **Replace current file** only.                                        | Not by an experiment you should run; ask AWS Support.                                                            |
| Does a CSS-only `set-ui-customization` call work, and what does it do to an existing logo? | Not documented. AWS says CSS and logo can't be set separately.                                                               | Step 5b read-back, only if you have to restore.                                                                  |
| Does a CDK deployment that changes the attachment clear the logo?                          | Not documented (see below).                                                                                                  | Read `ImageUrl` after such a deployment.                                                                         |
| Does `ImageUrl` come back empty or absent for a client with no logo?                       | Not documented.                                                                                                              | Step 2 prints `Prior logo: none` or `yes`.                                                                       |
| What does the focused **Sign in** button look like?                                        | Not documented; the CSS cannot style it.                                                                                     | Step 4, item 2.                                                                                                  |

## What a later CDK deployment can do to the logo

What is documented: the attachment resource has only `CSS`, `ClientId`, and `UserPoolId`. A `CSS` change updates in place with no interruption, and a `ClientId` or `UserPoolId` change replaces the resource. AWS says logo and CSS cannot be set separately, and it does not say what a CSS-only update does to a logo that was set outside CloudFormation. Nothing here could be tested without an AWS write, so treat that as **unverified**.

Handle it as if a deployment that changes the attachment **may clear the logo**:

- **Before a deployment**, run `npx cdk diff` (read-only). If `AWS::Cognito::UserPoolUICustomizationAttachment` is not in the diff, CloudFormation does not touch it and the logo stays.
- **If it is in the diff** (a CSS edit, a client or pool replacement, or recreating the stack), run steps 1 to 4 again right after the deployment, including the backup. Step 3 is safe to repeat in a new folder: it writes the CSS from the same commit that was deployed, so CDK and the console never disagree.
- **Check `ImageUrl`** after every deployment that touched the attachment.
- **Drift:** applying the same CSS by hand makes no drift for CloudFormation, which tracks only `CSS`.
- **Do not** add the logo to CDK without a new decision: there is no property for it, and a custom resource would be a larger change than this branding.

export function successRate({
  succeeded,
  failed,
}: {
  succeeded: number;
  failed: number;
}) {
  const finished = succeeded + failed;
  return finished ? succeeded / finished : null;
}

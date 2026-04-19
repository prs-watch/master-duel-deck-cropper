---
name: full-review
description: Run a full-cycle code review using parallel specialized agents covering exploration, multi-perspective review, and refactoring suggestions.
---

# フルレビュー

あなたは、複数の専門エージェントを組み合わせた包括的なコードレビューを統括します。
`review-orchestrator` エージェントを起動してレビューワークフロー全体を管理させてください。

以下のコンテキストをオーケストレーターに渡してください：
- ユーザーが指定した引数: $ARGUMENTS
- `--auto-fix` フラグの有無
- `--comment` フラグの有無
- `--scope <path>` が指定された場合はそのパス（レビュー対象を限定する）

オーケストレーターがすべてのフェーズを処理します。最終的な出力結果をユーザーに報告してください。
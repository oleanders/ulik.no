module MultiplicationTest exposing (tests)

import Expect
import Multiplication.Page as Game exposing (Msg(..), Outcome(..))
import Test exposing (Test, describe, test)


step msg model =
    Game.update msg model |> Tuple.first


initial =
    Tuple.first Game.init


question =
    step (Chosen initial.request ( 7, False )) initial


tests : Test
tests =
    describe "Gangetabellen"
        [ test "checks correct and incorrect answers, allowing retries" <|
            \_ ->
                let
                    wrong =
                        question |> step (ChangeAnswer "41") |> step Check

                    right =
                        wrong |> step (ChangeAnswer "42") |> step Check
                in
                Expect.equal ( Incorrect, Correct ) ( wrong.outcome, right.outcome )
        , test "rejects nonnumeric answers and accepts zero" <|
            \_ ->
                let
                    zero =
                        initial |> step (Chosen initial.request ( 0, True ))
                in
                Expect.equal ( Invalid, Correct )
                    ( (zero |> step (ChangeAnswer "no") |> step Check).outcome
                    , (zero |> step (ChangeAnswer "0") |> step Check).outcome
                    )
        , test "table change invalidates earlier random responses and clears answer" <|
            \_ ->
                let
                    changed =
                        question |> step (ChangeAnswer "42") |> step Check |> step (ChooseTable 10)

                    stale =
                        step (Chosen initial.request ( 3, False )) changed

                    fresh =
                        stale |> step (Chosen changed.request ( 10, True )) |> step (ChangeAnswer "100") |> step Check
                in
                Expect.equal ( ( 10, Nothing, "" ), Correct ) ( ( changed.table, stale.question, changed.answer ), fresh.outcome )
        , test "next question clears previous answer and feedback" <|
            \_ ->
                let
                    next =
                        question |> step (ChangeAnswer "42") |> step Check |> step Next
                in
                Expect.equal ( "", Unanswered, Nothing ) ( next.answer, next.outcome, next.question )
        ]

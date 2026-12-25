module Multiplication.Page exposing (Model, Msg(..), Outcome(..), init, subscriptions, update, view)

import Browser.Dom
import Html exposing (Html, button, div, form, h1, h2, input, label, p, section, span, text)
import Html.Attributes exposing (attribute, class, classList, disabled, for, id, type_, value)
import Html.Events exposing (onClick, onInput, onSubmit)
import Random
import Task


type Outcome
    = Unanswered
    | Correct
    | Incorrect
    | Invalid


type alias Model =
    { table : Int
    , question : Maybe ( Int, Bool )
    , answer : String
    , outcome : Outcome
    , request : Int
    , focusAnswer : Bool
    }


type Msg
    = ChooseTable Int
    | Next
    | Chosen Int ( Int, Bool )
    | ChangeAnswer String
    | Check
    | NoOp


init : ( Model, Cmd Msg )
init =
    next { table = 6, question = Nothing, answer = "", outcome = Unanswered, request = 0, focusAnswer = False }


next : Model -> ( Model, Cmd Msg )
next model =
    let
        request =
            model.request + 1
    in
    ( { model | question = Nothing, answer = "", outcome = Unanswered, request = request }
    , Random.generate (Chosen request) (Random.pair (Random.int 0 10) (Random.uniform False [ True ]))
    )


update : Msg -> Model -> ( Model, Cmd Msg )
update msg model =
    case msg of
        ChooseTable table ->
            if table >= 1 && table <= 10 then
                next { model | table = table, focusAnswer = False }

            else
                ( model, Cmd.none )

        Next ->
            next { model | focusAnswer = True }

        Chosen request question ->
            if request == model.request && model.question == Nothing then
                ( { model | question = Just question, focusAnswer = False }
                , if model.focusAnswer then
                    Task.attempt (always NoOp) (Browser.Dom.focus "multiplication-answer")

                  else
                    Cmd.none
                )

            else
                ( model, Cmd.none )

        ChangeAnswer answer ->
            ( { model | answer = answer, outcome = Unanswered }, Cmd.none )

        NoOp ->
            ( model, Cmd.none )

        Check ->
            case model.question of
                Nothing ->
                    ( model, Cmd.none )

                Just ( factor, _ ) ->
                    ( { model
                        | outcome =
                            if String.trim model.answer == "" then
                                Unanswered

                            else
                                case String.toInt (String.trim model.answer) of
                                    Just answer ->
                                        if answer == model.table * factor then
                                            Correct

                                        else
                                            Incorrect

                                    Nothing ->
                                        Invalid
                      }
                    , Cmd.none
                    )


subscriptions : Model -> Sub Msg
subscriptions _ =
    Sub.none


view : Model -> Html Msg
view model =
    div [ class "multiplication-page" ]
        [ section [ class "terminal-panel" ]
            [ p [ class "prompt" ] [ text "$ ./gangetabellen" ]
            , h1 [] [ text "gangetabellen" ]
            , p [ class "description" ] [ text "Velg en gangetabell, regn ut og prøv igjen. Ingen tidtaking." ]
            , div [ class "tables", attribute "role" "group", attribute "aria-label" "Velg gangetabell" ]
                (List.range 1 10
                    |> List.map
                        (\table ->
                            button
                                [ type_ "button"
                                , attribute "aria-pressed"
                                    (if model.table == table then
                                        "true"

                                     else
                                        "false"
                                    )
                                , onClick (ChooseTable table)
                                ]
                                [ text (String.fromInt table ++ "-gangen") ]
                        )
                )
            , h2 [] [ text (String.fromInt model.table ++ "-gangen") ]
            , form [ onSubmit Check ]
                [ label [ for "multiplication-answer" ] [ text "Hva blir svaret?" ]
                , div [ class "equation" ]
                    [ span [ class "problem" ]
                        [ text
                            (case model.question of
                                Just ( factor, reversed ) ->
                                    if reversed then
                                        String.fromInt factor ++ " × " ++ String.fromInt model.table ++ " ="

                                    else
                                        String.fromInt model.table ++ " × " ++ String.fromInt factor ++ " ="

                                Nothing ->
                                    "…"
                            )
                        ]
                    , input
                        [ id "multiplication-answer"
                        , type_ "text"
                        , attribute "inputmode" "numeric"
                        , attribute "enterkeyhint" "enter"
                        , attribute "autocomplete" "off"
                        , disabled (model.question == Nothing)
                        , value model.answer
                        , onInput ChangeAnswer
                        ]
                        []
                    , button [ type_ "submit", disabled (model.question == Nothing) ] [ text "Sjekk svar" ]
                    ]
                , p
                    [ classList [ ( "feedback", True ), ( "correct", model.outcome == Correct ), ( "incorrect", model.outcome == Incorrect || model.outcome == Invalid ) ]
                    , attribute "role" "status"
                    ]
                    [ text
                        (case model.outcome of
                            Unanswered ->
                                "Skriv inn svaret og trykk Enter."

                            Correct ->
                                "Riktig! Bra jobbet."

                            Incorrect ->
                                "Ikke helt. Prøv igjen!"

                            Invalid ->
                                "Skriv inn et helt tall."
                        )
                    ]
                , div [ class "actions" ]
                    [ button [ type_ "button", onClick Next ] [ text "Neste oppgave" ]
                    ]
                ]
            ]
        ]

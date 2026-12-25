module Multiplication.Page exposing (Model, Msg(..), Outcome(..), init, subscriptions, update, view)

import Html exposing (Html, button, div, form, h1, h2, input, label, p, section, span, text)
import Html.Attributes exposing (attribute, class, classList, disabled, for, id, type_, value)
import Html.Events exposing (on, onClick, onInput, onSubmit)
import Json.Decode as Decode
import Json.Encode as Encode
import Ports
import Random
import Time


type Outcome
    = Unanswered
    | Correct Int
    | Incorrect
    | Invalid


type alias Model =
    { table : Int
    , question : Maybe ( Int, Bool )
    , answer : String
    , outcome : Outcome
    , request : Int
    }


type Msg
    = ChooseTable Int
    | Next
    | Chosen Int ( Int, Bool )
    | ChangeAnswer String
    | Check
    | Blur Bool
    | Tick


init : ( Model, Cmd Msg )
init =
    next { table = 6, question = Nothing, answer = "", outcome = Unanswered, request = 0 }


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
                next { model | table = table }

            else
                ( model, Cmd.none )

        Next ->
            next model

        Chosen request question ->
            if request == model.request && model.question == Nothing then
                ( { model | question = Just question }, Cmd.none )

            else
                ( model, Cmd.none )

        ChangeAnswer answer ->
            ( { model | answer = answer, outcome = Unanswered }, Cmd.none )

        Check ->
            check False model

        Blur noTarget ->
            check noTarget model

        Tick ->
            case model.outcome of
                Correct seconds ->
                    if seconds <= 1 then
                        next model

                    else
                        ( { model | outcome = Correct (seconds - 1) }, Cmd.none )

                _ ->
                    ( model, Cmd.none )


check : Bool -> Model -> ( Model, Cmd Msg )
check retry model =
    case model.question of
        Nothing ->
            ( model, Cmd.none )

        Just ( factor, _ ) ->
            let
                outcome =
                    if String.trim model.answer == "" then
                        Unanswered

                    else
                        case String.toInt (String.trim model.answer) of
                            Just answer ->
                                if answer == model.table * factor then
                                    case model.outcome of
                                        Correct seconds ->
                                            Correct seconds

                                        _ ->
                                            Correct 3

                                else
                                    Incorrect

                            Nothing ->
                                Invalid
            in
            ( { model | outcome = outcome }
            , if retry && model.outcome == Unanswered && (outcome == Incorrect || outcome == Invalid) then
                Ports.send (Encode.object [ ( "domain", Encode.string "multiplication" ), ( "action", Encode.string "retry" ) ])

              else
                Cmd.none
            )


subscriptions : Model -> Sub Msg
subscriptions model =
    case model.outcome of
        Correct _ ->
            Time.every 1000 (always Tick)

        _ ->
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
            , form [ id "multiplication-form", onSubmit Check ]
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
                        , attribute "aria-invalid"
                            (if model.outcome == Incorrect || model.outcome == Invalid then
                                "true"

                             else
                                "false"
                            )
                        , value model.answer
                        , onInput ChangeAnswer
                        , on "blur" (Decode.oneOf [ Decode.field "relatedTarget" (Decode.null (Blur True)), Decode.succeed (Blur False) ])
                        ]
                        []
                    , button [ type_ "submit", disabled (model.question == Nothing) ] [ text "Sjekk svar" ]
                    ]
                , p
                    [ classList [ ( "feedback", True ), ( "correct", isCorrect model.outcome ), ( "incorrect", model.outcome == Incorrect || model.outcome == Invalid ) ]
                    , attribute "role" "status"
                    ]
                    [ text
                        (case model.outcome of
                            Unanswered ->
                                "Skriv inn svaret og trykk Enter."

                            Correct _ ->
                                "Riktig! Bra jobbet."

                            Incorrect ->
                                "Ikke helt. Prøv igjen!"

                            Invalid ->
                                "Skriv inn et helt tall."
                        )
                    ]
                , div [ class "actions" ]
                    [ button [ type_ "button", id "multiplication-next", onClick Next ]
                        [ text
                            (case model.outcome of
                                Correct seconds ->
                                    "Neste oppgave (" ++ String.fromInt seconds ++ ")"

                                _ ->
                                    "Neste oppgave"
                            )
                        ]
                    ]
                ]
            ]
        ]


isCorrect : Outcome -> Bool
isCorrect outcome =
    case outcome of
        Correct _ ->
            True

        _ ->
            False
